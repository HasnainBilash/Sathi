import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { shouldEscalateDisputeToAdmin } from "@/lib/ledger/settlement";
import type { NoticeStatus } from "@prisma/client";

type AllowedClientEvent =
  | "acknowledged"
  | "disputed"
  | "withdrawn"
  | "resolution_upheld"
  | "resolution_rejected";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; noticeId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, noticeId } = await context.params;
    const { eventType, note } = (await req.json()) as {
      eventType: AllowedClientEvent;
      note?: string;
    };

    if (
      ![
        "acknowledged",
        "disputed",
        "withdrawn",
        "resolution_upheld",
        "resolution_rejected",
      ].includes(eventType)
    ) {
      return NextResponse.json({ error: "Invalid eventType" }, { status: 400 });
    }

    if (eventType === "disputed" && !note?.trim()) {
      return NextResponse.json(
        { error: "A reason note is required when disputing a payment notice" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Concurrency lock on the payment notice row
      await tx.$queryRaw`SELECT id FROM payment_notices WHERE id = ${noticeId}::uuid FOR UPDATE`;

      const notice = await tx.paymentNotice.findUnique({
        where: { id: noticeId },
        include: {
          events: true,
          lineItemPayments: true,
          trip: {
            include: {
              members: { where: { voidedAt: null } },
            },
          },
        },
      });

      if (!notice || notice.tripId !== tripId) {
        return { status: 404, body: { error: "Payment notice not found" } };
      }

      const activeMember = notice.trip.members.find(
        (m) => m.userId === user.id
      );
      if (!activeMember) {
        return { status: 403, body: { error: "Active members only" } };
      }

      let nextStatus: NoticeStatus = notice.status;

      if (eventType === "withdrawn") {
        if (notice.payerId !== user.id) {
          return {
            status: 403,
            body: { error: "Only the payer can withdraw a notice" },
          };
        }
        if (notice.status !== "pending") {
          return {
            status: 409,
            body: { error: "Only pending notices can be withdrawn" },
          };
        }
        nextStatus = "withdrawn";
      } else if (eventType === "acknowledged") {
        if (notice.status !== "pending") {
          return {
            status: 409,
            body: { error: "Notice is no longer pending acknowledgment" },
          };
        }
        if (notice.payerId === user.id) {
          return {
            status: 400,
            body: { error: "Payer cannot acknowledge their own notice" },
          };
        }
        if (
          notice.noticeType === "settlement" &&
          notice.recipientId !== user.id
        ) {
          return {
            status: 403,
            body: {
              error: "Only the settlement recipient can acknowledge this notice",
            },
          };
        }
        const alreadyAcked = notice.events.some(
          (e) => e.actorId === user.id && e.eventType === "acknowledged"
        );
        if (alreadyAcked) {
          return {
            status: 409,
            body: { error: "You have already acknowledged this notice" },
          };
        }

        // Determine if all eligible members have now acknowledged
        const eligibleIds =
          notice.noticeType === "settlement"
            ? [notice.recipientId!]
            : notice.trip.members
                .filter((m) => m.userId !== notice.payerId)
                .map((m) => m.userId);

        const ackedSet = new Set(
          notice.events
            .filter((e) => e.eventType === "acknowledged" && e.actorId)
            .map((e) => e.actorId!)
        );
        ackedSet.add(user.id);

        if (eligibleIds.every((id) => ackedSet.has(id))) {
          nextStatus = "acknowledged";
        }
      } else if (eventType === "disputed") {
        if (notice.status !== "pending") {
          return {
            status: 409,
            body: { error: "Only pending notices can be disputed" },
          };
        }
        if (notice.payerId === user.id) {
          return {
            status: 400,
            body: { error: "Payer cannot dispute their own notice" },
          };
        }
        nextStatus = "disputed";
      } else if (
        eventType === "resolution_upheld" ||
        eventType === "resolution_rejected"
      ) {
        if (notice.status !== "disputed") {
          return {
            status: 409,
            body: { error: "Notice is not currently disputed" },
          };
        }
        if (!["host", "moderator"].includes(activeMember.role)) {
          return {
            status: 403,
            body: { error: "Host or moderator role required to resolve" },
          };
        }
        const disputerEvent = notice.events.find(
          (e) => e.eventType === "disputed"
        );
        const disputerId = disputerEvent?.actorId || "";

        if (user.id === notice.payerId || user.id === disputerId) {
          return {
            status: 403,
            body: { error: "You cannot resolve a dispute you are involved in" },
          };
        }
        if (
          notice.payerId === notice.trip.hostId ||
          disputerId === notice.trip.hostId
        ) {
          return {
            status: 403,
            body: {
              error:
                "Disputes involving the host are escalated to manual admin review",
            },
          };
        }

        nextStatus = "resolved";
      }

      // Append immutable event
      await tx.noticeEvent.create({
        data: {
          noticeId: notice.id,
          actorId: user.id,
          eventType,
          note: note?.trim() || null,
        },
      });

      // Check for automatic admin escalation on dispute
      if (eventType === "disputed") {
        const uninvolvedMods = notice.trip.members.filter(
          (m) =>
            m.role === "moderator" &&
            m.userId !== notice.payerId &&
            m.userId !== user.id
        ).length;

        if (
          shouldEscalateDisputeToAdmin(
            notice.trip.hostId,
            notice.payerId,
            user.id,
            uninvolvedMods
          )
        ) {
          await tx.noticeEvent.create({
            data: {
              noticeId: notice.id,
              actorId: null,
              eventType: "dispute_escalated",
              note: "Escalated to admin review (host involved in dispute)",
            },
          });
        }
      }

      const updated = await tx.paymentNotice.update({
        where: { id: notice.id },
        data: { status: nextStatus },
      });

      // Sync linked line_item.actualTotal when an expense becomes acknowledged/resolved
      if (
        notice.noticeType === "expense" &&
        (nextStatus === "acknowledged" ||
          (nextStatus === "resolved" && eventType === "resolution_upheld"))
      ) {
        for (const lip of notice.lineItemPayments) {
          const allConfirmed = await tx.lineItemPayment.findMany({
            where: {
              lineItemId: lip.lineItemId,
              notice: { status: { in: ["acknowledged", "resolved"] } },
            },
            include: { notice: { include: { events: true } } },
          });
          const validSum = allConfirmed.reduce((sum, p) => {
            const rejected = p.notice.events.some(
              (e) => e.eventType === "resolution_rejected"
            );
            return rejected ? sum : sum + Number(p.allocatedAmount);
          }, 0);
          await tx.lineItem.update({
            where: { id: lip.lineItemId },
            data: { actualTotal: validSum },
          });
        }
      }

      return { status: 200, body: { notice: updated } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Notice event error:", err);
    return NextResponse.json(
      { error: "Failed to record notice event" },
      { status: 500 }
    );
  }
}

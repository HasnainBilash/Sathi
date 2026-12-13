import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requiredQuorumCount } from "@/lib/ledger/settlement";

function verifyCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = req.headers.get("authorization");
  const xSecret = req.headers.get("x-cron-secret");
  return authHeader === `Bearer ${secret}` || xSecret === secret;
}

export async function POST(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  let autoAcknowledged = 0;
  let autoExpired = 0;

  const overdueNotices = await prisma.paymentNotice.findMany({
    where: {
      status: { in: ["pending", "disputed"] },
      deadlineAt: { lt: now },
    },
    include: {
      events: true,
      lineItemPayments: true,
      trip: {
        include: {
          members: { where: { voidedAt: null }, select: { userId: true } },
        },
      },
    },
  });

  for (const notice of overdueNotices) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payment_notices WHERE id = ${notice.id}::uuid FOR UPDATE`;

      const fresh = await tx.paymentNotice.findUnique({
        where: { id: notice.id },
        include: { events: true },
      });
      if (!fresh || !["pending", "disputed"].includes(fresh.status)) return;

      if (fresh.status === "disputed") {
        await tx.noticeEvent.create({
          data: {
            noticeId: fresh.id,
            actorId: null,
            eventType: "auto_expired",
            note: "Dispute resolution deadline passed; recorded as unresolved.",
          },
        });
        await tx.paymentNotice.update({
          where: { id: fresh.id },
          data: { status: "unresolved_recorded" },
        });
        autoExpired++;
        return;
      }

      // Pending notice: evaluate 2/3 quorum
      const eligibleIds =
        fresh.noticeType === "settlement" && fresh.recipientId
          ? [fresh.recipientId]
          : notice.trip.members
              .filter((m) => m.userId !== fresh.payerId)
              .map((m) => m.userId);

      const ackedSet = new Set(
        fresh.events
          .filter((e) => e.eventType === "acknowledged" && e.actorId)
          .map((e) => e.actorId!)
      );
      const hasDispute = fresh.events.some((e) => e.eventType === "disputed");
      const quorumNeeded = requiredQuorumCount(eligibleIds.length);

      if (!hasDispute && ackedSet.size >= quorumNeeded && eligibleIds.length > 0) {
        await tx.noticeEvent.create({
          data: {
            noticeId: fresh.id,
            actorId: null,
            eventType: "auto_acknowledged",
            note: `Deadline passed with ${ackedSet.size}/${eligibleIds.length} acknowledgments (2/3 quorum met).`,
          },
        });
        await tx.paymentNotice.update({
          where: { id: fresh.id },
          data: { status: "acknowledged" },
        });
        autoAcknowledged++;
      } else {
        await tx.noticeEvent.create({
          data: {
            noticeId: fresh.id,
            actorId: null,
            eventType: "auto_expired",
            note: `Deadline passed with ${ackedSet.size}/${eligibleIds.length} acknowledgments (below 2/3 quorum).`,
          },
        });
        await tx.paymentNotice.update({
          where: { id: fresh.id },
          data: { status: "unresolved_recorded" },
        });
        autoExpired++;
      }
    });
  }

  return NextResponse.json({
    ok: true,
    checked: overdueNotices.length,
    autoAcknowledged,
    autoExpired,
    timestamp: now.toISOString(),
  });
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ noticeId: string }> }
) {
  try {
    const { error, user: admin } = await requireAdminUser();
    if (error || !admin) return error!;

    const { noticeId } = await context.params;
    const { decision, note } = await req.json();

    if (
      decision !== "resolution_upheld" &&
      decision !== "resolution_rejected"
    ) {
      return NextResponse.json(
        { error: "Decision must be 'resolution_upheld' or 'resolution_rejected'" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payment_notices WHERE id = ${noticeId}::uuid FOR UPDATE`;

      const notice = await tx.paymentNotice.findUnique({
        where: { id: noticeId },
        include: { lineItemPayments: true },
      });
      if (!notice) return { status: 404, body: { error: "Notice not found" } };
      if (notice.status !== "disputed") {
        return {
          status: 409,
          body: { error: "Notice is no longer in disputed state" },
        };
      }

      await tx.noticeEvent.create({
        data: {
          noticeId: notice.id,
          actorId: admin.id,
          eventType: decision,
          note: note?.trim() || `Admin resolved: ${decision}`,
        },
      });

      const updated = await tx.paymentNotice.update({
        where: { id: notice.id },
        data: { status: "resolved" },
      });

      if (
        notice.noticeType === "expense" &&
        decision === "resolution_upheld"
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
    console.error("Admin dispute resolve error:", err);
    return NextResponse.json(
      { error: "Failed to resolve dispute" },
      { status: 500 }
    );
  }
}

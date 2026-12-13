import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId } = await context.params;

    const result = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: tripId } });
      if (!trip) return { status: 404, body: { error: "Trip not found" } };
      if (trip.hostId === user.id) {
        return {
          status: 400,
          body: { error: "Host cannot leave; cancel the trip instead" },
        };
      }

      const membership = await tx.tripMember.findUnique({
        where: { tripId_userId: { tripId, userId: user.id } },
      });
      if (!membership || membership.voidedAt) {
        return { status: 404, body: { error: "Active membership not found" } };
      }

      if (!["published", "forming", "locked"].includes(trip.status)) {
        return {
          status: 409,
          body: { error: "Cannot leave trip after it has started" },
        };
      }

      if (trip.status === "locked") {
        const ackedCount = await tx.paymentNotice.count({
          where: {
            tripId,
            payerId: user.id,
            status: { in: ["acknowledged", "resolved"] },
          },
        });
        if (ackedCount > 0) {
          return {
            status: 409,
            body: {
              error:
                "Cannot leave a locked trip with acknowledged payment notices",
            },
          };
        }
      }

      const now = new Date();
      await tx.tripMember.update({
        where: { id: membership.id },
        data: { voidedAt: now, voidReason: "left" },
      });

      await tx.lineItemParticipation.updateMany({
        where: {
          userId: user.id,
          voidedAt: null,
          lineItem: { tripId },
        },
        data: { voidedAt: now },
      });

      return { status: 200, body: { message: "Left trip successfully" } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Leave trip error:", err);
    return NextResponse.json(
      { error: "Failed to leave trip" },
      { status: 500 }
    );
  }
}

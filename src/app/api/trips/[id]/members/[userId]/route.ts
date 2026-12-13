import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { canKickMember } from "@/lib/trips/stateMachine";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; userId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, userId: targetUserId } = await context.params;
    const { action } = await req.json();

    if (
      !["promote_moderator", "demote_member", "kick", "depart_mid_trip"].includes(
        action
      )
    ) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: tripId } });
      if (!trip) return { status: 404, body: { error: "Trip not found" } };
      if (trip.hostId !== user.id) {
        return { status: 403, body: { error: "Host access required" } };
      }
      if (targetUserId === trip.hostId) {
        return {
          status: 400,
          body: { error: "Cannot modify host membership" },
        };
      }

      const membership = await tx.tripMember.findUnique({
        where: { tripId_userId: { tripId, userId: targetUserId } },
      });
      if (!membership || membership.voidedAt) {
        return { status: 404, body: { error: "Active member not found" } };
      }

      if (action === "promote_moderator" || action === "demote_member") {
        const updated = await tx.tripMember.update({
          where: { id: membership.id },
          data: {
            role: action === "promote_moderator" ? "moderator" : "member",
          },
        });
        return { status: 200, body: { member: updated } };
      }

      if (action === "kick") {
        const ackedCount = await tx.paymentNotice.count({
          where: {
            tripId,
            payerId: targetUserId,
            status: { in: ["acknowledged", "resolved"] },
          },
        });
        const check = canKickMember(trip.status, ackedCount > 0);
        if (!check.ok) {
          return { status: 409, body: { error: check.error } };
        }
      }

      if (action === "depart_mid_trip" && trip.status !== "in_progress") {
        return {
          status: 409,
          body: {
            error: "depart_mid_trip is only valid while trip is in_progress",
          },
        };
      }

      const now = new Date();
      // Soft-void member and their line_item_participation rows; payment notices remain intact
      const updated = await tx.tripMember.update({
        where: { id: membership.id },
        data: {
          voidedAt: now,
          voidReason: action === "kick" ? "kicked" : "departed_mid_trip",
        },
      });

      await tx.lineItemParticipation.updateMany({
        where: {
          userId: targetUserId,
          voidedAt: null,
          lineItem: { tripId },
        },
        data: { voidedAt: now },
      });

      return { status: 200, body: { member: updated } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Member update error:", err);
    return NextResponse.json(
      { error: "Failed to update member" },
      { status: 500 }
    );
  }
}

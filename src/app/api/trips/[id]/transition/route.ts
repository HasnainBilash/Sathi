import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { invalidateCache } from "@/lib/route-cache";
import {
  validateTripTransition,
  type TripAction,
} from "@/lib/trips/stateMachine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id } = await context.params;
    const { action, cancellationReason, forceDefaultShare } = (await req.json()) as {
      action: TripAction;
      cancellationReason?: string;
      forceDefaultShare?: boolean;
    };

    if (!["publish", "lock", "start", "complete", "cancel"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Lock trip row for concurrency safety
      await tx.$queryRaw`SELECT id FROM trips WHERE id = ${id}::uuid FOR UPDATE`;

      const trip = await tx.trip.findUnique({
        where: { id },
        include: {
          host: { select: { kycStatus: true } },
          members: { where: { voidedAt: null }, select: { userId: true } },
          lineItems: {
            where: { status: { in: ["approved", "proposed"] } },
            include: {
              participations: {
                where: { voidedAt: null },
                select: { userId: true },
              },
            },
          },
          paymentNotices: {
            where: { status: { in: ["acknowledged", "resolved"] } },
            select: { id: true },
          },
        },
      });

      if (!trip) {
        return { status: 404, body: { error: "Trip not found" } };
      }
      if (trip.hostId !== user.id) {
        return { status: 403, body: { error: "Host access required" } };
      }

      // Auto-approve host's proposed items on publish
      if (action === "publish") {
        await tx.lineItem.updateMany({
          where: { tripId: trip.id, status: "proposed" },
          data: { status: "approved", approvedBy: user.id },
        });
      }

      // Compute unvoted (member, approvedLineItem) pairs
      const approvedItems = trip.lineItems.filter(
        (li) => li.status === "approved"
      );
      const unvotedPairs: { userId: string; lineItemId: string }[] = [];
      for (const item of approvedItems) {
        const votedIds = new Set(item.participations.map((p) => p.userId));
        for (const m of trip.members) {
          if (!votedIds.has(m.userId)) {
            unvotedPairs.push({ userId: m.userId, lineItemId: item.id });
          }
        }
      }

      // Deadlock guard: if host explicitly resolves join_deadline deadlock by defaulting to share
      if (action === "lock" && forceDefaultShare && unvotedPairs.length > 0) {
        await tx.lineItemParticipation.createMany({
          data: unvotedPairs.map((pair) => ({
            lineItemId: pair.lineItemId,
            userId: pair.userId,
            mode: "share",
          })),
        });
      }

      const validation = validateTripTransition(action, {
        currentStatus: trip.status,
        hostVerified: trip.host.kycStatus === "verified",
        hasValidDates: trip.startDate <= trip.endDate,
        lineItemCount: trip.lineItems.length,
        unvotedPairsCount: forceDefaultShare ? 0 : unvotedPairs.length,
        hasAcknowledgedPayments: trip.paymentNotices.length > 0,
        cancellationReason,
      });

      if (!validation.ok || !validation.nextStatus) {
        return {
          status: 409,
          body: {
            error: validation.error,
            code: validation.code,
            unvotedCount: unvotedPairs.length,
          },
        };
      }

      const now = new Date();
      const updated = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: validation.nextStatus,
          ...(validation.nextStatus === "published" ? { publishedAt: now } : {}),
          ...(validation.nextStatus === "locked" ? { lockedAt: now } : {}),
          ...(validation.nextStatus === "completed" ? { completedAt: now } : {}),
          ...(validation.nextStatus === "cancelled"
            ? {
                cancelledAt: now,
                cancellationReason: cancellationReason?.trim() || null,
              }
            : {}),
        },
      });

      if (validation.nextStatus === "cancelled") {
        await tx.paymentNotice.updateMany({
          where: { tripId: trip.id, status: "pending" },
          data: { status: "withdrawn" },
        });
      }

      return {
        status: 200,
        body: {
          trip: updated,
          requiresSettlement: validation.requiresSettlement ?? false,
        },
      };
    });

    invalidateCache("trip-detail:");
    invalidateCache("my-trips:");

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Trip transition error:", err);
    return NextResponse.json(
      { error: "Failed to transition trip" },
      { status: 500 }
    );
  }
}

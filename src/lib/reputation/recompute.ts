import { prisma } from "../prisma";

export const RATING_WINDOW_DAYS = 7;

export function getRatingWindowEnd(completedAt: Date): Date {
  return new Date(
    completedAt.getTime() + RATING_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );
}

/**
 * Ratings are blind (hidden from recipients and public) until either:
 * 1. The 7-day post-trip window has closed, OR
 * 2. Every active member has submitted at least one rating for every other active member.
 */
export function areTripRatingsVisible(
  completedAt: Date | null,
  activeMemberCount: number,
  submittedPairCount: number,
  now: Date = new Date()
): boolean {
  if (!completedAt) return false;
  if (now >= getRatingWindowEnd(completedAt)) return true;
  if (activeMemberCount <= 1) return true;
  const requiredPairs = activeMemberCount * (activeMemberCount - 1);
  return submittedPairCount >= requiredPairs;
}

export async function recomputeUserReputation(userId: string) {
  const [
    tripsCompleted,
    tripsHosted,
    tripsCancelledAsHost,
    ratingsAgg,
    payerNotices,
    disputerEvents,
  ] = await Promise.all([
    prisma.tripMember.count({
      where: {
        userId,
        voidedAt: null,
        trip: { status: { in: ["completed", "settled", "archived"] } },
      },
    }),
    prisma.trip.count({
      where: {
        hostId: userId,
        status: { in: ["completed", "settled", "archived"] },
      },
    }),
    prisma.trip.count({
      where: {
        hostId: userId,
        status: "cancelled",
      },
    }),
    prisma.tripRating.aggregate({
      where: { rateeId: userId },
      _avg: { overall: true },
    }),
    prisma.paymentNotice.findMany({
      where: {
        payerId: userId,
        status: "resolved",
        events: { some: { eventType: "resolution_rejected" } },
      },
      select: { id: true },
    }),
    prisma.noticeEvent.findMany({
      where: {
        actorId: userId,
        eventType: "disputed",
        notice: {
          status: "resolved",
          events: { some: { eventType: "resolution_upheld" } },
        },
      },
      select: { noticeId: true },
      distinct: ["noticeId"],
    }),
  ]);

  const avgRating = ratingsAgg._avg.overall
    ? Number(ratingsAgg._avg.overall.toFixed(2))
    : 0;

  return prisma.userReputation.upsert({
    where: { userId },
    create: {
      userId,
      tripsCompleted,
      tripsHosted,
      tripsCancelledAsHost,
      avgRating,
      disputesLostAsPayer: payerNotices.length,
      disputesLostAsDisputer: disputerEvents.length,
      lastComputedAt: new Date(),
    },
    update: {
      tripsCompleted,
      tripsHosted,
      tripsCancelledAsHost,
      avgRating,
      disputesLostAsPayer: payerNotices.length,
      disputesLostAsDisputer: disputerEvents.length,
      lastComputedAt: new Date(),
    },
  });
}

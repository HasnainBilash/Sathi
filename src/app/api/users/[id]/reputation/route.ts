import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { areTripRatingsVisible } from "@/lib/reputation/recompute";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: targetUserId } = await context.params;
  const session = await auth();
  const viewerId = session?.user?.id || null;
  const isAdmin = session?.user?.role === "admin";

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      fullName: true,
      kycStatus: true,
      kycVerifiedAt: true,
      subscriptionTier: true,
      createdAt: true,
      reputation: true,
    },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Host-only detail is visible to self, admin, or any host with a join request from this user
  const isHostOfPendingRequest = viewerId
    ? (await prisma.joinRequest.count({
        where: {
          userId: targetUserId,
          trip: { hostId: viewerId },
        },
      })) > 0
    : false;
  const canSeeAudit =
    isAdmin || viewerId === targetUserId || isHostOfPendingRequest;

  const [unresolvedNotices, receivedRatings, ratingCount, memberships] = await Promise.all([
    canSeeAudit
      ? prisma.paymentNotice.findMany({
          where: {
            payerId: targetUserId,
            status: "unresolved_recorded",
          },
          include: {
            trip: { select: { id: true, title: true } },
            events: {
              include: { actor: { select: { id: true, fullName: true } } },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
    prisma.tripRating.findMany({
      where: { rateeId: targetUserId },
      include: {
        rater: { select: { id: true, fullName: true } },
        trip: {
          select: {
            id: true,
            title: true,
            completedAt: true,
            members: { where: { voidedAt: null }, select: { userId: true } },
            _count: { select: { ratings: true } },
          },
        },
      },
      orderBy: { submittedAt: "desc" },
      take: 30,
    }),
    prisma.tripRating.count({ where: { rateeId: targetUserId } }),
    prisma.tripMember.findMany({
      where: { userId: targetUserId, voidedAt: null },
      include: {
        trip: {
          select: {
            id: true,
            title: true,
            startDate: true,
            endDate: true,
            status: true,
            hostId: true,
            host: { select: { fullName: true } },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    }),
  ]);

  const visibleRatings = receivedRatings
    .filter((r) =>
      areTripRatingsVisible(
        r.trip.completedAt,
        r.trip.members.length,
        r.trip._count.ratings
      )
    )
    .map((r) => ({
      id: r.id,
      tripId: r.tripId,
      tripTitle: r.trip.title,
      raterName: r.rater.fullName,
      reliability: r.reliability,
      communication: r.communication,
      punctuality: r.punctuality,
      overall: r.overall,
      note: r.note,
      submittedAt: r.submittedAt,
    }));

  return NextResponse.json({
    user: {
      id: target.id,
      fullName: target.fullName,
      kycStatus: target.kycStatus,
      kycVerifiedAt: target.kycVerifiedAt,
      subscriptionTier: target.subscriptionTier,
      createdAt: target.createdAt,
    },
    reputation: target.reputation
      ? {
          tripsCompleted: target.reputation.tripsCompleted,
          tripsHosted: target.reputation.tripsHosted,
          tripsCancelledAsHost: target.reputation.tripsCancelledAsHost,
          avgRating: Number(target.reputation.avgRating),
          disputesLostAsPayer: target.reputation.disputesLostAsPayer,
          disputesLostAsDisputer: target.reputation.disputesLostAsDisputer,
          lastComputedAt: target.reputation.lastComputedAt,
        }
      : {
          tripsCompleted: 0,
          tripsHosted: 0,
          tripsCancelledAsHost: 0,
          avgRating: 0,
          disputesLostAsPayer: 0,
          disputesLostAsDisputer: 0,
          lastComputedAt: null,
        },
    visibleRatings,
    ratingCount,
    trips: memberships.map((m) => ({
      id: m.trip.id,
      title: m.trip.title,
      startDate: m.trip.startDate,
      endDate: m.trip.endDate,
      status: m.trip.status,
      role: m.role,
      hostName: m.trip.host.fullName,
      isHost: m.trip.hostId === targetUserId,
    })),
    canSeeAudit,
    unresolvedAudit: unresolvedNotices.map((n) => ({
      id: n.id,
      tripId: n.tripId,
      tripTitle: n.trip.title,
      amount: Number(n.amount),
      noticeType: n.noticeType,
      status: n.status,
      deadlineAt: n.deadlineAt,
      events: n.events.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        note: e.note,
        actorName: e.actor?.fullName || "System",
        createdAt: e.createdAt,
      })),
    })),
  });
}

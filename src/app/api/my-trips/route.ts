import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getCached, setCached } from "@/lib/route-cache";

function perPerson(total: number, maxMembers: number | null, memberCount: number) {
  const capacity = Math.max(maxMembers ?? 0, memberCount, 1);
  return Math.round(total / capacity);
}

export async function GET(req: NextRequest) {
  const { error, user } = await requireSessionUser();
  if (error || !user) return error!;

  const cacheKey = `my-trips:${user.id}`;
  const fresh = req.nextUrl.searchParams.has("fresh");
  if (!fresh) {
    const cached = getCached<{
      hostedTrips: unknown[];
      joinedTrips: unknown[];
      sentRequests: unknown[];
    }>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }
  }

  const [hostedTrips, memberships, sentRequests] = await Promise.all([
    prisma.trip.findMany({
      where: { hostId: user.id },
      include: {
        host: {
          select: {
            id: true,
            fullName: true,
            kycStatus: true,
            reputation: { select: { avgRating: true, tripsCompleted: true } },
          },
        },
        members: { where: { voidedAt: null }, select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tripMember.findMany({
      where: {
        userId: user.id,
        voidedAt: null,
        trip: { hostId: { not: user.id } },
      },
      include: {
        trip: {
          include: {
            host: {
              select: {
                id: true,
                fullName: true,
                kycStatus: true,
                reputation: { select: { avgRating: true, tripsCompleted: true } },
              },
            },
            members: { where: { voidedAt: null }, select: { id: true } },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    }),
    prisma.joinRequest.findMany({
      where: {
        userId: user.id,
        status: { in: ["pending", "accepted", "rejected"] },
      },
      include: {
        trip: {
          select: {
            id: true,
            title: true,
            destination: true,
            startDate: true,
            endDate: true,
            status: true,
            host: { select: { fullName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const allTrips = [
    ...hostedTrips.map((t) => t.id),
    ...memberships.map((m) => m.trip.id),
  ];
  const uniqueTripIds = [...new Set(allTrips)];

  const [lineItems, pendingCounts] = await Promise.all([
    prisma.lineItem.findMany({
      where: {
        tripId: { in: uniqueTripIds },
        status: { in: ["approved", "proposed", "locked"] },
      },
      select: { tripId: true, estimatedTotal: true },
    }),
    prisma.joinRequest.groupBy({
      by: ["tripId"],
      where: { tripId: { in: hostedTrips.map((t) => t.id) }, status: "pending" },
      _count: { _all: true },
    }),
  ]);

  const totals = new Map<string, number>();
  for (const item of lineItems) {
    totals.set(item.tripId, (totals.get(item.tripId) ?? 0) + Number(item.estimatedTotal));
  }
  const pendingByTrip = new Map<string, number>(
    pendingCounts.map((row) => [row.tripId, row._count._all])
  );

  const enrich = (trip: {
    id: string;
    title: string;
    destination: unknown;
    startDate: Date;
    endDate: Date;
    maxMembers: number | null;
    status: string;
    host: { id: string; fullName: string; kycStatus: string; reputation: { avgRating: unknown; tripsCompleted: number } | null };
    members: Array<{ id: string }>;
  }) => {
    const memberCount = Math.max(trip.members.length, 1);
    return {
      id: trip.id,
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      maxMembers: trip.maxMembers,
      maxGroupSize: trip.maxMembers,
      status: trip.status,
      memberCount,
      pendingJoinRequests: pendingByTrip.get(trip.id) ?? 0,
      estimatedPerPerson: perPerson(
        totals.get(trip.id) ?? 0,
        trip.maxMembers,
        memberCount
      ),
      budgetPerPerson: perPerson(
        totals.get(trip.id) ?? 0,
        trip.maxMembers,
        memberCount
      ),
      creator: {
        id: trip.host.id,
        name: trip.host.fullName,
        fullName: trip.host.fullName,
        kycStatus: trip.host.kycStatus,
        avgRating: trip.host.reputation ? Number(trip.host.reputation.avgRating) : 0,
        tripsCompleted: trip.host.reputation?.tripsCompleted ?? 0,
      },
    };
  };

  const body = {
    hostedTrips: hostedTrips.map(enrich),
    joinedTrips: memberships.map((m) => enrich(m.trip)),
    sentRequests: sentRequests.map((req) => ({
      id: req.id,
      status: req.status.toUpperCase(),
      message: req.introMessage,
      trip: {
        id: req.trip.id,
        title: req.trip.title,
        destination: req.trip.destination,
        startDate: req.trip.startDate,
        endDate: req.trip.endDate,
        status: req.trip.status,
        hostName: req.trip.host.fullName,
      },
    })),
  };

  if (!fresh) setCached(cacheKey, 15_000, body);
  return NextResponse.json(body, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

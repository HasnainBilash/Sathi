import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import {
  areTripRatingsVisible,
  getRatingWindowEnd,
  recomputeUserReputation,
} from "@/lib/reputation/recompute";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const { id: tripId } = await context.params;
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      members: {
        where: { voidedAt: null },
        include: { user: { select: { id: true, fullName: true } } },
      },
      ratings: {
        include: {
          rater: { select: { id: true, fullName: true } },
          ratee: { select: { id: true, fullName: true } },
        },
        orderBy: { submittedAt: "desc" },
      },
    },
  });

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }
  const isMember = trip.members.some((m) => m.userId === user.id);
  if (!isMember) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }

  const visible = areTripRatingsVisible(
    trip.completedAt,
    trip.members.length,
    trip.ratings.length
  );
  const windowEndsAt = trip.completedAt
    ? getRatingWindowEnd(trip.completedAt).toISOString()
    : null;
  const windowOpen =
    trip.status === "completed" &&
    (!windowEndsAt || new Date() < new Date(windowEndsAt));

  return NextResponse.json({
    visible,
    windowOpen,
    windowEndsAt,
    totalSubmitted: trip.ratings.length,
    totalRequired: Math.max(0, trip.members.length * (trip.members.length - 1)),
    mySubmittedRatings: trip.ratings
      .filter((r) => r.raterId === user.id)
      .map((r) => ({
        rateeId: r.rateeId,
        reliability: r.reliability,
        communication: r.communication,
        punctuality: r.punctuality,
        overall: r.overall,
        note: r.note,
      })),
    revealedRatings: visible
      ? trip.ratings.map((r) => ({
          id: r.id,
          rater: r.rater,
          ratee: r.ratee,
          reliability: r.reliability,
          communication: r.communication,
          punctuality: r.punctuality,
          overall: r.overall,
          note: r.note,
          submittedAt: r.submittedAt,
        }))
      : [],
    peers: trip.members
      .filter((m) => m.userId !== user.id)
      .map((m) => ({ userId: m.userId, fullName: m.user.fullName })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId } = await context.params;
    const { rateeId, reliability, communication, punctuality, overall, note } =
      await req.json();

    if (!rateeId || rateeId === user.id) {
      return NextResponse.json(
        { error: "Select another trip member to rate" },
        { status: 400 }
      );
    }

    const scores = [reliability, communication, punctuality, overall].map(Number);
    if (scores.some((s) => !Number.isInteger(s) || s < 1 || s > 5)) {
      return NextResponse.json(
        { error: "All rating scores must be integers between 1 and 5" },
        { status: 400 }
      );
    }

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { where: { voidedAt: null } } },
    });
    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    if (trip.status !== "completed") {
      return NextResponse.json(
        { error: "Ratings are only accepted on completed trips" },
        { status: 409 }
      );
    }
    if (trip.completedAt && new Date() > getRatingWindowEnd(trip.completedAt)) {
      return NextResponse.json(
        { error: "The 7-day rating window for this trip has closed" },
        { status: 409 }
      );
    }

    const raterActive = trip.members.some((m) => m.userId === user.id);
    const rateeActive = trip.members.some((m) => m.userId === rateeId);
    if (!raterActive || !rateeActive) {
      return NextResponse.json(
        { error: "Both rater and ratee must be active members of the trip" },
        { status: 403 }
      );
    }

    const rating = await prisma.tripRating.upsert({
      where: {
        tripId_raterId_rateeId: {
          tripId,
          raterId: user.id,
          rateeId,
        },
      },
      create: {
        tripId,
        raterId: user.id,
        rateeId,
        reliability: scores[0],
        communication: scores[1],
        punctuality: scores[2],
        overall: scores[3],
        note: note ? String(note).trim() : null,
      },
      update: {
        reliability: scores[0],
        communication: scores[1],
        punctuality: scores[2],
        overall: scores[3],
        note: note ? String(note).trim() : null,
        submittedAt: new Date(),
      },
    });

    const totalSubmitted = await prisma.tripRating.count({ where: { tripId } });
    const nowVisible = areTripRatingsVisible(
      trip.completedAt,
      trip.members.length,
      totalSubmitted
    );

    if (nowVisible) {
      await recomputeUserReputation(rateeId);
    }

    return NextResponse.json(
      { rating, visible: nowVisible },
      { status: 201 }
    );
  } catch (err) {
    console.error("Submit rating error:", err);
    return NextResponse.json(
      { error: "Failed to submit rating" },
      { status: 500 }
    );
  }
}

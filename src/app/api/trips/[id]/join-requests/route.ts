import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId } = await context.params;
    const { introMessage } = await req.json().catch(() => ({}));

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: { where: { voidedAt: null }, select: { userId: true } },
      },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    if (!["published", "forming"].includes(trip.status)) {
      return NextResponse.json(
        { error: "This trip is not accepting join requests" },
        { status: 409 }
      );
    }
    if (trip.members.some((m) => m.userId === user.id)) {
      return NextResponse.json(
        { error: "You are already a member of this trip" },
        { status: 409 }
      );
    }
    if (trip.maxMembers && trip.members.length >= trip.maxMembers) {
      return NextResponse.json(
        { error: "Trip has reached maximum capacity" },
        { status: 409 }
      );
    }

    // Gender preference check
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { gender: true },
    });
    if (trip.genderPreference === "women_only" && dbUser?.gender !== "female") {
      return NextResponse.json(
        { error: "This trip is restricted to women-only travelers" },
        { status: 403 }
      );
    }
    if (trip.genderPreference === "men_only" && dbUser?.gender !== "male") {
      return NextResponse.json(
        { error: "This trip is restricted to men-only travelers" },
        { status: 403 }
      );
    }

    const existingPending = await prisma.joinRequest.findFirst({
      where: { tripId, userId: user.id, status: "pending" },
    });
    if (existingPending) {
      return NextResponse.json(
        { error: "You already have a pending join request for this trip" },
        { status: 409 }
      );
    }

    const request = await prisma.joinRequest.create({
      data: {
        tripId,
        userId: user.id,
        introMessage: introMessage ? String(introMessage).trim() : null,
        status: "pending",
      },
    });

    return NextResponse.json({ joinRequest: request }, { status: 201 });
  } catch (err) {
    console.error("Join request error:", err);
    return NextResponse.json(
      { error: "Failed to submit join request" },
      { status: 500 }
    );
  }
}

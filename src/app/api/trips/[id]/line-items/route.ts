import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import type { LineItemCategory } from "@prisma/client";

const VALID_CATEGORIES: LineItemCategory[] = [
  "transport",
  "accommodation",
  "food",
  "activity",
  "other",
];

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId } = await context.params;
    const { title, description, category, dayNumber, estimatedTotal } =
      await req.json();

    if (!title || estimatedTotal === undefined || Number(estimatedTotal) < 0) {
      return NextResponse.json(
        { error: "Valid title and estimatedTotal are required" },
        { status: 400 }
      );
    }

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
      include: { trip: { select: { status: true, hostId: true } } },
    });

    if (
      !membership ||
      membership.voidedAt ||
      !["host", "moderator"].includes(membership.role)
    ) {
      return NextResponse.json(
        { error: "Host or moderator role required to add line items" },
        { status: 403 }
      );
    }

    const tripStatus = membership.trip.status;
    if (
      tripStatus === "in_progress" &&
      membership.role !== "host"
    ) {
      return NextResponse.json(
        { error: "Only host can add line items during an active trip" },
        { status: 403 }
      );
    }
    if (["completed", "settled", "cancelled", "archived"].includes(tripStatus)) {
      return NextResponse.json(
        { error: "Cannot add line items in the trip's current state" },
        { status: 409 }
      );
    }

    const cat: LineItemCategory = VALID_CATEGORIES.includes(category)
      ? category
      : "other";

    const lineItem = await prisma.lineItem.create({
      data: {
        tripId,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        category: cat,
        dayNumber: dayNumber ? Number(dayNumber) : null,
        estimatedTotal: Number(estimatedTotal),
        status: "approved",
        createdBy: user.id,
        approvedBy: user.id,
      },
    });

    return NextResponse.json({ lineItem }, { status: 201 });
  } catch (err) {
    console.error("Create line item error:", err);
    return NextResponse.json(
      { error: "Failed to create line item" },
      { status: 500 }
    );
  }
}

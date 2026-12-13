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
    const { lineItemId, title, category, estimatedTotal, description, dayNumber } =
      await req.json();

    if (!title || estimatedTotal === undefined || Number(estimatedTotal) < 0) {
      return NextResponse.json(
        { error: "Valid title and estimatedTotal are required" },
        { status: 400 }
      );
    }

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
      include: { trip: { select: { status: true } } },
    });
    if (!membership || membership.voidedAt) {
      return NextResponse.json({ error: "Members only" }, { status: 403 });
    }

    if (!["published", "forming"].includes(membership.trip.status)) {
      return NextResponse.json(
        { error: "Add-requests are only accepted before the roster locks" },
        { status: 409 }
      );
    }

    const addRequest = await prisma.addRequest.create({
      data: {
        tripId,
        requestedBy: user.id,
        lineItemId: lineItemId || null,
        payload: {
          title: String(title).trim(),
          category: category || "other",
          estimatedTotal: Number(estimatedTotal),
          description: description ? String(description).trim() : null,
          dayNumber: dayNumber ? Number(dayNumber) : null,
        },
      },
    });

    return NextResponse.json({ addRequest }, { status: 201 });
  } catch (err) {
    console.error("Add-request error:", err);
    return NextResponse.json(
      { error: "Failed to submit add-request" },
      { status: 500 }
    );
  }
}

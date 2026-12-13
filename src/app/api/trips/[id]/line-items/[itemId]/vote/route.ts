import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, itemId } = await context.params;
    const { mode, individualBudget } = await req.json();

    if (mode !== "share" && mode !== "individual") {
      return NextResponse.json(
        { error: "Mode must be 'share' or 'individual'" },
        { status: 400 }
      );
    }
    if (
      mode === "individual" &&
      (individualBudget === undefined || Number(individualBudget) < 0)
    ) {
      return NextResponse.json(
        { error: "Valid individualBudget is required for individual mode" },
        { status: 400 }
      );
    }

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
      include: { trip: { select: { status: true } } },
    });
    if (!membership || membership.voidedAt) {
      return NextResponse.json(
        { error: "Only active trip members can vote" },
        { status: 403 }
      );
    }

    if (!["draft", "published", "forming"].includes(membership.trip.status)) {
      return NextResponse.json(
        { error: "Participation votes are locked once the roster is locked" },
        { status: 409 }
      );
    }

    const lineItem = await prisma.lineItem.findUnique({
      where: { id: itemId },
      select: { id: true, tripId: true, status: true },
    });
    if (!lineItem || lineItem.tripId !== tripId || lineItem.status !== "approved") {
      return NextResponse.json(
        { error: "Approved line item not found" },
        { status: 404 }
      );
    }

    const existing = await prisma.lineItemParticipation.findFirst({
      where: { lineItemId: itemId, userId: user.id, voidedAt: null },
    });

    const participation = existing
      ? await prisma.lineItemParticipation.update({
          where: { id: existing.id },
          data: {
            mode,
            individualBudget:
              mode === "individual" ? Number(individualBudget) : null,
            votedAt: new Date(),
          },
        })
      : await prisma.lineItemParticipation.create({
          data: {
            lineItemId: itemId,
            userId: user.id,
            mode,
            individualBudget:
              mode === "individual" ? Number(individualBudget) : null,
          },
        });

    return NextResponse.json({ participation });
  } catch (err) {
    console.error("Vote error:", err);
    return NextResponse.json({ error: "Failed to save vote" }, { status: 500 });
  }
}

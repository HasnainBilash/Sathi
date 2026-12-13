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

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, itemId } = await context.params;
    const { title, description, category, dayNumber, estimatedTotal, actualTotal } =
      await req.json();

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
      include: { trip: { select: { status: true } } },
    });

    if (
      !membership ||
      membership.voidedAt ||
      !["host", "moderator"].includes(membership.role)
    ) {
      return NextResponse.json(
        { error: "Host or moderator role required to edit line items" },
        { status: 403 }
      );
    }

    if (["completed", "settled", "cancelled", "archived"].includes(membership.trip.status)) {
      return NextResponse.json(
        { error: "Line items cannot be edited after trip completion" },
        { status: 409 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.lineItem.findUnique({
        where: { id: itemId },
        include: {
          participations: { where: { voidedAt: null } },
        },
      });

      if (!existing || existing.tripId !== tripId) {
        return { status: 404, body: { error: "Line item not found" } };
      }
      if (existing.status === "superseded" || existing.status === "cancelled") {
        return {
          status: 409,
          body: { error: "Cannot edit a superseded or cancelled line item" },
        };
      }

      // Mark old version superseded
      await tx.lineItem.update({
        where: { id: existing.id },
        data: { status: "superseded" },
      });

      const nextCat =
        category && VALID_CATEGORIES.includes(category)
          ? category
          : existing.category;

      const created = await tx.lineItem.create({
        data: {
          tripId,
          title: title ? String(title).trim() : existing.title,
          description:
            description !== undefined
              ? description
                ? String(description).trim()
                : null
              : existing.description,
          category: nextCat,
          dayNumber:
            dayNumber !== undefined
              ? dayNumber
                ? Number(dayNumber)
                : null
              : existing.dayNumber,
          estimatedTotal:
            estimatedTotal !== undefined
              ? Number(estimatedTotal)
              : existing.estimatedTotal,
          actualTotal:
            actualTotal !== undefined
              ? actualTotal !== null
                ? Number(actualTotal)
                : null
              : existing.actualTotal,
          version: existing.version + 1,
          supersedesId: existing.id,
          status: "approved",
          createdBy: user.id,
          approvedBy: user.id,
        },
      });

      // Carry forward active participations to the new version
      if (existing.participations.length > 0) {
        await tx.lineItemParticipation.createMany({
          data: existing.participations.map((p) => ({
            lineItemId: created.id,
            userId: p.userId,
            mode: p.mode,
            individualBudget: p.individualBudget,
            votedAt: p.votedAt,
          })),
        });
      }

      return { status: 200, body: { lineItem: created } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Edit line item error:", err);
    return NextResponse.json(
      { error: "Failed to edit line item" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, itemId } = await context.params;

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
      include: { trip: { select: { status: true } } },
    });

    if (
      !membership ||
      membership.voidedAt ||
      !["host", "moderator"].includes(membership.role)
    ) {
      return NextResponse.json(
        { error: "Host or moderator role required" },
        { status: 403 }
      );
    }

    if (!["draft", "published", "forming"].includes(membership.trip.status)) {
      return NextResponse.json(
        { error: "Cannot delete line items after roster lock" },
        { status: 409 }
      );
    }

    await prisma.lineItem.updateMany({
      where: { id: itemId, tripId },
      data: { status: "cancelled" },
    });

    return NextResponse.json({ message: "Line item cancelled" });
  } catch (err) {
    console.error("Delete line item error:", err);
    return NextResponse.json(
      { error: "Failed to delete line item" },
      { status: 500 }
    );
  }
}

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
  context: { params: Promise<{ id: string; reqId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, reqId } = await context.params;
    const { decision } = await req.json();

    if (decision !== "approve" && decision !== "reject") {
      return NextResponse.json(
        { error: "Decision must be 'approve' or 'reject'" },
        { status: 400 }
      );
    }

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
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

    const result = await prisma.$transaction(async (tx) => {
      const addReq = await tx.addRequest.findUnique({ where: { id: reqId } });
      if (!addReq || addReq.tripId !== tripId) {
        return { status: 404, body: { error: "Add-request not found" } };
      }
      if (addReq.status !== "pending") {
        return { status: 409, body: { error: "Add-request already processed" } };
      }

      if (decision === "approve") {
        const p = addReq.payload as {
          title?: string;
          category?: LineItemCategory;
          estimatedTotal?: number;
          description?: string | null;
          dayNumber?: number | null;
        };
        const cat: LineItemCategory =
          p.category && VALID_CATEGORIES.includes(p.category)
            ? p.category
            : "other";

        if (addReq.lineItemId) {
          const existing = await tx.lineItem.findUnique({
            where: { id: addReq.lineItemId },
            include: { participations: { where: { voidedAt: null } } },
          });
          if (existing && existing.status !== "superseded") {
            await tx.lineItem.update({
              where: { id: existing.id },
              data: { status: "superseded" },
            });
            const created = await tx.lineItem.create({
              data: {
                tripId,
                title: p.title || existing.title,
                description:
                  p.description !== undefined ? p.description : existing.description,
                category: cat,
                dayNumber:
                  p.dayNumber !== undefined ? p.dayNumber : existing.dayNumber,
                estimatedTotal: p.estimatedTotal ?? existing.estimatedTotal,
                version: existing.version + 1,
                supersedesId: existing.id,
                status: "approved",
                createdBy: addReq.requestedBy,
                approvedBy: user.id,
              },
            });
            if (existing.participations.length > 0) {
              await tx.lineItemParticipation.createMany({
                data: existing.participations.map((part) => ({
                  lineItemId: created.id,
                  userId: part.userId,
                  mode: part.mode,
                  individualBudget: part.individualBudget,
                  votedAt: part.votedAt,
                })),
              });
            }
          }
        } else {
          await tx.lineItem.create({
            data: {
              tripId,
              title: p.title || "Proposed Item",
              description: p.description ?? null,
              category: cat,
              dayNumber: p.dayNumber ?? null,
              estimatedTotal: p.estimatedTotal ?? 0,
              status: "approved",
              createdBy: addReq.requestedBy,
              approvedBy: user.id,
            },
          });
        }
      }

      const updated = await tx.addRequest.update({
        where: { id: reqId },
        data: {
          status: decision === "approve" ? "approved" : "rejected",
          respondedBy: user.id,
          respondedAt: new Date(),
        },
      });

      return { status: 200, body: { addRequest: updated } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Add-request response error:", err);
    return NextResponse.json(
      { error: "Failed to respond to add-request" },
      { status: 500 }
    );
  }
}

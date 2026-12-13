import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { computeNoticeDeadline } from "@/lib/ledger/settlement";
import type { EvidenceType } from "@prisma/client";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const { id: tripId } = await context.params;
  const membership = await prisma.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId: user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }

  const notices = await prisma.paymentNotice.findMany({
    where: { tripId },
    include: {
      payer: { select: { id: true, fullName: true } },
      recipient: { select: { id: true, fullName: true } },
      lineItemPayments: {
        include: { lineItem: { select: { id: true, title: true } } },
      },
      events: {
        include: { actor: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    notices: notices.map((n) => ({
      ...n,
      amount: Number(n.amount),
      lineItemPayments: n.lineItemPayments.map((lip) => ({
        ...lip,
        allocatedAmount: Number(lip.allocatedAmount),
      })),
    })),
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
    const {
      noticeType = "expense",
      recipientId,
      amount,
      paidAt,
      evidenceType = "none",
      transactionId,
      receiptUrl,
      note,
      lineItemAllocations,
    } = await req.json();

    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    if (noticeType === "settlement" && !recipientId) {
      return NextResponse.json(
        { error: "recipientId is required for settlement notices" },
        { status: 400 }
      );
    }

    if (noticeType === "expense") {
      if (
        !Array.isArray(lineItemAllocations) ||
        lineItemAllocations.length === 0
      ) {
        return NextResponse.json(
          {
            error:
              "Expense notices must link to at least one line item to keep the ledger zero-sum",
          },
          { status: 400 }
        );
      }
      const allocSum = lineItemAllocations.reduce(
        (s: number, a: { allocatedAmount: number }) =>
          s + Number(a.allocatedAmount || 0),
        0
      );
      if (Math.abs(allocSum - parsedAmount) > 0.01) {
        return NextResponse.json(
          { error: "Line item allocations must sum to total payment amount" },
          { status: 400 }
        );
      }
    }

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: { where: { voidedAt: null }, select: { userId: true } },
      },
    });
    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    if (!trip.members.some((m) => m.userId === user.id)) {
      return NextResponse.json({ error: "Members only" }, { status: 403 });
    }
    if (!["locked", "in_progress", "completed"].includes(trip.status)) {
      return NextResponse.json(
        {
          error:
            "Payment notices can only be logged in locked, in_progress, or completed states",
        },
        { status: 409 }
      );
    }

    const validEvidence: EvidenceType[] = [
      "none",
      "transaction_id",
      "receipt_image",
      "both",
    ];
    const resolvedEvidence: EvidenceType = validEvidence.includes(evidenceType)
      ? evidenceType
      : "none";

    const now = new Date();
    const deadlineAt = computeNoticeDeadline(
      now,
      trip.paymentAckDeadlineHours,
      trip.endDate,
      trip.status
    );

    const notice = await prisma.$transaction(async (tx) => {
      const created = await tx.paymentNotice.create({
        data: {
          tripId,
          noticeType: noticeType === "settlement" ? "settlement" : "expense",
          payerId: user.id,
          recipientId: noticeType === "settlement" ? recipientId : null,
          amount: parsedAmount,
          paidAt: paidAt ? new Date(paidAt) : now,
          evidenceType: resolvedEvidence,
          transactionId: transactionId ? String(transactionId).trim() : null,
          receiptUrl: receiptUrl ? String(receiptUrl).trim() : null,
          note: note ? String(note).trim() : null,
          status: "pending",
          deadlineAt,
        },
      });

      if (noticeType === "expense" && Array.isArray(lineItemAllocations)) {
        await tx.lineItemPayment.createMany({
          data: lineItemAllocations.map(
            (a: { lineItemId: string; allocatedAmount: number }) => ({
              lineItemId: a.lineItemId,
              noticeId: created.id,
              allocatedAmount: Number(a.allocatedAmount),
            })
          ),
        });
      }

      await tx.noticeEvent.create({
        data: {
          noticeId: created.id,
          actorId: user.id,
          eventType: "created",
          note: note ? String(note).trim() : null,
        },
      });

      return created;
    });

    return NextResponse.json({ notice }, { status: 201 });
  } catch (err) {
    console.error("Create notice error:", err);
    return NextResponse.json(
      { error: "Failed to create payment notice" },
      { status: 500 }
    );
  }
}

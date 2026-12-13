import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import {
  calculateTripNets,
  computeMinimumSettlements,
} from "@/lib/ledger/settlement";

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
        include: { user: { select: { id: true, fullName: true } } },
        orderBy: { joinedAt: "asc" },
      },
      lineItems: {
        where: { status: { in: ["approved", "locked"] } },
        include: {
          participations: { where: { voidedAt: null } },
        },
      },
      paymentNotices: {
        include: { events: true },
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

  // Include active members + any kicked/departed members who have acknowledged notices
  const ackedPayerIds = new Set(
    trip.paymentNotices
      .filter((n) => ["acknowledged", "resolved"].includes(n.status))
      .map((n) => n.payerId)
  );
  const relevantMembers = trip.members.filter(
    (m) => !m.voidedAt || ackedPayerIds.has(m.userId)
  );

  // Filter out notices that were resolved as rejected
  const validNotices = trip.paymentNotices.filter(
    (n) => !n.events.some((e) => e.eventType === "resolution_rejected")
  );

  const nets = calculateTripNets(
    trip.lineItems.map((li) => ({
      id: li.id,
      title: li.title,
      estimatedTotal: Number(li.estimatedTotal),
      actualTotal: li.actualTotal !== null ? Number(li.actualTotal) : null,
      status: li.status,
      participations: li.participations.map((p) => ({
        userId: p.userId,
        mode: p.mode,
        individualBudget:
          p.individualBudget !== null ? Number(p.individualBudget) : null,
        voidedAt: p.voidedAt,
      })),
    })),
    relevantMembers.map((m) => ({
      userId: m.userId,
      fullName: m.user.fullName,
      joinedAt: m.joinedAt,
    })),
    validNotices.map((n) => ({
      id: n.id,
      payerId: n.payerId,
      noticeType: n.noticeType,
      amount: Number(n.amount),
      status: n.status,
    }))
  );

  const nameMap = new Map(
    relevantMembers.map((m) => [m.userId, m.user.fullName])
  );
  const transfers = computeMinimumSettlements(nets).map((t) => ({
    ...t,
    fromName: nameMap.get(t.fromUserId) || "Member",
    toName: nameMap.get(t.toUserId) || "Member",
  }));

  return NextResponse.json({ nets, transfers });
}

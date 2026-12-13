import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recomputeUserReputation } from "@/lib/reputation/recompute";
import {
  calculateTripNets,
  computeMinimumSettlements,
} from "@/lib/ledger/settlement";

function verifyCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = req.headers.get("authorization");
  const xSecret = req.headers.get("x-cron-secret");
  return authHeader === `Bearer ${secret}` || xSecret === secret;
}

export async function POST(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  // 1. Trip auto-transitions
  const started = await prisma.trip.updateMany({
    where: { status: "locked", startDate: { lte: now } },
    data: { status: "in_progress" },
  });

  const completed = await prisma.trip.updateMany({
    where: { status: "in_progress", endDate: { lt: now } },
    data: { status: "completed", completedAt: now },
  });

  const settledCandidates = await prisma.trip.findMany({
    where: { status: "completed", completedAt: { lt: sevenDaysAgo } },
    include: {
      paymentNotices: { select: { status: true } },
    },
  });
  let settledCount = 0;
  for (const t of settledCandidates) {
    const hasOpenNotices = t.paymentNotices.some((n) =>
      ["pending", "disputed"].includes(n.status)
    );
    if (!hasOpenNotices) {
      await prisma.trip.update({
        where: { id: t.id },
        data: { status: "settled" },
      });
      settledCount++;
    }
  }

  const archived = await prisma.trip.updateMany({
    where: {
      OR: [
        { status: "settled", updatedAt: { lt: ninetyDaysAgo } },
        { status: "cancelled", cancelledAt: { lt: ninetyDaysAgo } },
      ],
    },
    data: { status: "archived" },
  });

  // 2. 30-day KYC retention purge (null out raw media URLs & encrypted doc number, keep keyed hash)
  const purgedKyc = await prisma.kycSubmission.updateMany({
    where: {
      status: { in: ["approved", "rejected"] },
      reviewedAt: { lt: thirtyDaysAgo },
      purgedAt: null,
    },
    data: {
      documentNumberEncrypted: null,
      documentFrontUrl: null,
      documentBackUrl: null,
      selfieUrl: null,
      purgedAt: now,
    },
  });

  // 3. Recompute reputation for all users with completed/settled/cancelled trips or ratings
  const usersToRecompute = await prisma.user.findMany({
    select: { id: true },
  });
  for (const u of usersToRecompute) {
    await recomputeUserReputation(u.id);
  }

  // 4. Nightly zero-sum ledger reconciliation
  const activeTrips = await prisma.trip.findMany({
    where: { status: { in: ["locked", "in_progress", "completed"] } },
    include: {
      members: {
        where: { voidedAt: null },
        include: { user: { select: { fullName: true } } },
        orderBy: { joinedAt: "asc" },
      },
      lineItems: {
        where: { status: { in: ["approved", "locked"] } },
        include: { participations: { where: { voidedAt: null } } },
      },
      paymentNotices: { include: { events: true } },
    },
  });

  const reconciliationIssues: Array<{ tripId: string; netSum: number }> = [];
  for (const t of activeTrips) {
    if (t.members.length === 0) continue;
    const validNotices = t.paymentNotices.filter(
      (n) => !n.events.some((e) => e.eventType === "resolution_rejected")
    );
    const nets = calculateTripNets(
      t.lineItems.map((li) => ({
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
      t.members.map((m) => ({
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
    const netSum = nets.reduce((s, n) => s + n.net, 0);
    // Keep algorithm exercised
    computeMinimumSettlements(nets);
    if (netSum !== 0 && validNotices.some((n) => n.status === "acknowledged")) {
      reconciliationIssues.push({ tripId: t.id, netSum });
    }
  }

  return NextResponse.json({
    ok: true,
    transitions: {
      started: started.count,
      completed: completed.count,
      settled: settledCount,
      archived: archived.count,
    },
    purgedKyc: purgedKyc.count,
    recomputedUsers: usersToRecompute.length,
    reconciliationIssues,
    timestamp: now.toISOString(),
  });
}

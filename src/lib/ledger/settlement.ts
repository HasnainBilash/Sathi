import type { TripStatus } from "@prisma/client";
import {
  calculateTripCosts,
  type LineItemInput,
  type MemberRef,
} from "./costs";

export function requiredQuorumCount(eligibleMembersCount: number): number {
  if (eligibleMembersCount <= 0) return 0;
  return Math.max(1, Math.ceil((eligibleMembersCount * 2) / 3));
}

export function computeNoticeDeadline(
  createdAt: Date,
  ackDeadlineHours: number,
  tripEndDate: Date,
  tripStatus: TripStatus
): Date {
  const standardDeadline = new Date(
    createdAt.getTime() + ackDeadlineHours * 60 * 60 * 1000
  );
  if (tripStatus === "in_progress") {
    const postTripDeadline = new Date(
      tripEndDate.getTime() + 48 * 60 * 60 * 1000
    );
    return standardDeadline > postTripDeadline
      ? standardDeadline
      : postTripDeadline;
  }
  return standardDeadline;
}

export function shouldEscalateDisputeToAdmin(
  hostId: string,
  payerId: string,
  disputerId: string,
  uninvolvedModeratorCount: number
): boolean {
  // If host is either payer or disputer, escalate to admin to prevent power-imbalance pressure
  if (payerId === hostId || disputerId === hostId) return true;
  // If host is not involved, host can resolve unless there's no uninvolved host/mod
  return uninvolvedModeratorCount < 0;
}

export interface ExpenseNoticeInput {
  id: string;
  payerId: string;
  noticeType: "expense" | "settlement";
  amount: number;
  status: string;
}

export interface NetBalance {
  userId: string;
  fullName: string;
  paid: number;
  share: number;
  net: number; // positive = owed money, negative = owes money
}

export interface SettlementTransfer {
  fromUserId: string;
  toUserId: string;
  amount: number;
}

export function calculateTripNets(
  lineItems: LineItemInput[],
  members: MemberRef[],
  notices: ExpenseNoticeInput[]
): NetBalance[] {
  const costs = calculateTripCosts(lineItems, members);

  const paidByUser: Record<string, number> = {};
  for (const m of members) {
    paidByUser[m.userId] = 0;
  }

  for (const n of notices) {
    // Exclude settlement notices so they never double-count as expenses
    if (
      n.noticeType === "expense" &&
      ["acknowledged", "resolved"].includes(n.status)
    ) {
      paidByUser[n.payerId] =
        (paidByUser[n.payerId] ?? 0) + Math.round(n.amount);
    }
  }

  return members.map((m) => {
    const paid = paidByUser[m.userId] ?? 0;
    const share = costs.byUser[m.userId]?.totalShare ?? 0;
    return {
      userId: m.userId,
      fullName: m.fullName,
      paid,
      share,
      net: paid - share,
    };
  });
}

/**
 * Greedy minimum-transaction settlement algorithm.
 * Matches largest creditor with largest debtor iteratively.
 */
export function computeMinimumSettlements(
  nets: NetBalance[]
): SettlementTransfer[] {
  const creditors = nets
    .filter((n) => n.net > 0)
    .map((n) => ({ userId: n.userId, remaining: n.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const debtors = nets
    .filter((n) => n.net < 0)
    .map((n) => ({ userId: n.userId, remaining: -n.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SettlementTransfer[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const cred = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(cred.remaining, debt.remaining);

    if (amount > 0) {
      transfers.push({
        fromUserId: debt.userId,
        toUserId: cred.userId,
        amount,
      });
    }

    cred.remaining -= amount;
    debt.remaining -= amount;

    if (cred.remaining === 0) ci++;
    if (debt.remaining === 0) di++;
  }

  return transfers;
}

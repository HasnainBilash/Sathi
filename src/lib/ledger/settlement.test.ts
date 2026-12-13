import { describe, it, expect } from "vitest";
import {
  calculateTripNets,
  computeMinimumSettlements,
  computeNoticeDeadline,
  requiredQuorumCount,
  shouldEscalateDisputeToAdmin,
} from "./settlement";

describe("Payment quorum, deadlines, disputes & settlement", () => {
  it("computes 2/3 quorum rounded up (min 1) across group sizes", () => {
    expect(requiredQuorumCount(1)).toBe(1);
    expect(requiredQuorumCount(2)).toBe(2);
    expect(requiredQuorumCount(3)).toBe(2);
    expect(requiredQuorumCount(4)).toBe(3);
    expect(requiredQuorumCount(6)).toBe(4);
    expect(requiredQuorumCount(10)).toBe(7);
  });

  it("extends mid-trip notice deadline to trip.end_date + 48h", () => {
    const createdAt = new Date("2026-12-10T10:00:00Z");
    const tripEnd = new Date("2026-12-15T18:00:00Z");

    const inProgressDeadline = computeNoticeDeadline(
      createdAt,
      48,
      tripEnd,
      "in_progress"
    );
    expect(inProgressDeadline.toISOString()).toBe("2026-12-17T18:00:00.000Z");

    const lockedDeadline = computeNoticeDeadline(
      createdAt,
      48,
      tripEnd,
      "locked"
    );
    expect(lockedDeadline.toISOString()).toBe("2026-12-12T10:00:00.000Z");
  });

  it("escalates dispute to admin when host is payer or disputer", () => {
    expect(shouldEscalateDisputeToAdmin("host1", "host1", "m2", 1)).toBe(true);
    expect(shouldEscalateDisputeToAdmin("host1", "m1", "host1", 1)).toBe(true);
    expect(shouldEscalateDisputeToAdmin("host1", "m1", "m2", 0)).toBe(false);
  });

  it("excludes settlement notices from expense nets and computes zero-sum greedy transfers", () => {
    const members = [
      { userId: "u1", fullName: "Ahmed", joinedAt: "2026-12-01T10:00:00Z" },
      { userId: "u2", fullName: "Karim", joinedAt: "2026-12-01T11:00:00Z" },
      { userId: "u3", fullName: "Nusrat", joinedAt: "2026-12-01T12:00:00Z" },
    ];

    const lineItems = [
      {
        id: "li1",
        title: "Hotel",
        estimatedTotal: 9000,
        actualTotal: 9000,
        status: "approved",
        participations: [
          { userId: "u1", mode: "share" as const, individualBudget: null },
          { userId: "u2", mode: "share" as const, individualBudget: null },
          { userId: "u3", mode: "share" as const, individualBudget: null },
        ],
      },
    ];

    const notices = [
      {
        id: "n1",
        payerId: "u1",
        noticeType: "expense" as const,
        amount: 9000,
        status: "acknowledged",
      },
      // Settlement notice must NOT be counted as an expense payment
      {
        id: "s1",
        payerId: "u2",
        noticeType: "settlement" as const,
        amount: 3000,
        status: "acknowledged",
      },
    ];

    const nets = calculateTripNets(lineItems, members, notices);
    const sumNets = nets.reduce((s, n) => s + n.net, 0);
    expect(sumNets).toBe(0);

    const transfers = computeMinimumSettlements(nets);
    expect(transfers).toEqual([
      { fromUserId: "u2", toUserId: "u1", amount: 3000 },
      { fromUserId: "u3", toUserId: "u1", amount: 3000 },
    ]);
  });
});

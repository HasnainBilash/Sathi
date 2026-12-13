import { describe, it, expect } from "vitest";
import { calculateLineItemShares, calculateTripCosts } from "./costs";

describe("Deterministic cost & rounding engine", () => {
  const members = [
    { userId: "u2", fullName: "Karim", joinedAt: "2026-12-01T12:00:00Z" },
    { userId: "u1", fullName: "Ahmed", joinedAt: "2026-12-01T10:00:00Z" },
    { userId: "u3", fullName: "Nusrat", joinedAt: "2026-12-01T14:00:00Z" },
  ];

  it("distributes odd Taka remainder to earliest-joined sharers deterministically", () => {
    const ordered = [...members].sort(
      (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
    );
    const shares = calculateLineItemShares(10001, ordered);

    // 10001 / 3 = 3333 remainder 2 -> u1 (3334), u2 (3334), u3 (3333)
    expect(shares.u1).toBe(3334);
    expect(shares.u2).toBe(3334);
    expect(shares.u3).toBe(3333);
    expect(shares.u1 + shares.u2 + shares.u3).toBe(10001);
  });

  it("handles mixed share + individual budgets and excludes voided participations", () => {
    const summary = calculateTripCosts(
      [
        {
          id: "li1",
          title: "Chander Gari",
          estimatedTotal: 9001,
          actualTotal: null,
          status: "approved",
          participations: [
            { userId: "u1", mode: "share", individualBudget: null },
            { userId: "u2", mode: "share", individualBudget: null },
            { userId: "u3", mode: "individual", individualBudget: 1500 },
            // Voided kicked member should not affect split
            {
              userId: "u4",
              mode: "share",
              individualBudget: null,
              voidedAt: "2026-12-02T00:00:00Z",
            },
          ],
        },
      ],
      members
    );

    // 9001 split between u1 and u2 -> u1=4501, u2=4500; u3 pays 1500 individual
    expect(summary.byUser.u1.totalShare).toBe(4501);
    expect(summary.byUser.u2.totalShare).toBe(4500);
    expect(summary.byUser.u3.totalShare).toBe(1500);
    expect(summary.byUser.u1.savings).toBe(9001 - 4501);
    expect(summary.groupSavings).toBe(9001 - 4501 + (9001 - 4500));
  });
});

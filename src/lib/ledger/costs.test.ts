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

  it("funds individual budgets from the item total instead of double-counting them", () => {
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

    // 1500 is covered by u3 individually; the remaining 7501 is split u1/u2.
    expect(summary.byUser.u1.totalShare).toBe(3751);
    expect(summary.byUser.u2.totalShare).toBe(3750);
    expect(summary.byUser.u3.totalShare).toBe(1500);
    expect(
      summary.byUser.u1.totalShare +
        summary.byUser.u2.totalShare +
        summary.byUser.u3.totalShare
    ).toBe(9001);

    const breakdown = summary.itemBreakdowns[0];
    expect(breakdown.sharerCount).toBe(2);
    expect(breakdown.individualCount).toBe(1);
    expect(Object.values(breakdown.sharesByUser).reduce((a, b) => a + b, 0)).toBe(9001);
    expect(breakdown.sharesByUser.u1).toBe(3751);
    expect(breakdown.sharesByUser.u2).toBe(3750);
    expect(breakdown.sharesByUser.u3).toBe(1500);

    expect(summary.byUser.u1.savings).toBe(9001 - 3751);
    expect(summary.byUser.u2.savings).toBe(9001 - 3750);
    expect(summary.byUser.u3.savings).toBe(9001 - 1500);
    expect(summary.groupSavings).toBe(
      (9001 - 3751) + (9001 - 3750) + (9001 - 1500)
    );
  });

  it("charges a full individual budget and nothing to sharers when the item is covered", () => {
    const summary = calculateTripCosts(
      [
        {
          id: "li2",
          title: "Private guide",
          estimatedTotal: 10000,
          actualTotal: null,
          status: "approved",
          participations: [
            { userId: "u1", mode: "share", individualBudget: null },
            { userId: "u2", mode: "individual", individualBudget: 10000 },
            { userId: "u3", mode: "individual", individualBudget: 0 },
          ],
        },
      ],
      members
    );

    expect(summary.byUser.u1.totalShare).toBe(0);
    expect(summary.byUser.u2.totalShare).toBe(10000);
    expect(summary.byUser.u3.totalShare).toBe(0);
    expect(summary.groupSavings).toBe(10000 - 0 + 10000 - 10000 + 10000 - 0);
  });

  it("scales individual budgets down when they exceed the line item", () => {
    const summary = calculateTripCosts(
      [
        {
          id: "li3",
          title: "Overbooked budgets",
          estimatedTotal: 1000,
          actualTotal: null,
          status: "approved",
          participations: [
            { userId: "u1", mode: "individual", individualBudget: 600 },
            { userId: "u2", mode: "individual", individualBudget: 800 },
          ],
        },
      ],
      members
    );

    expect(summary.byUser.u1.totalShare + summary.byUser.u2.totalShare).toBe(1000);
    expect(summary.byUser.u1.totalShare).toBeGreaterThan(0);
    expect(summary.byUser.u2.totalShare).toBeGreaterThan(0);
  });
});

import { describe, it, expect } from "vitest";
import { canKickMember, validateTripTransition } from "./stateMachine";

describe("Trip state machine", () => {
  it("allows draft -> published when host verified, dates valid, and >=1 item", () => {
    const res = validateTripTransition("publish", {
      currentStatus: "draft",
      hostVerified: true,
      hasValidDates: true,
      lineItemCount: 1,
      unvotedPairsCount: 0,
      hasAcknowledgedPayments: false,
    });
    expect(res.ok).toBe(true);
    expect(res.nextStatus).toBe("published");
  });

  it("blocks forming -> locked when any active member has unvoted items", () => {
    const res = validateTripTransition("lock", {
      currentStatus: "forming",
      hostVerified: true,
      hasValidDates: true,
      lineItemCount: 2,
      unvotedPairsCount: 1,
      hasAcknowledgedPayments: false,
    });
    expect(res.ok).toBe(false);
    expect(res.code).toBe("UNVOTED_ITEMS_DEADLOCK");
  });

  it("allows cancelling with acknowledged payments when reason provided and flags settlement", () => {
    const noReason = validateTripTransition("cancel", {
      currentStatus: "locked",
      hostVerified: true,
      hasValidDates: true,
      lineItemCount: 2,
      unvotedPairsCount: 0,
      hasAcknowledgedPayments: true,
    });
    expect(noReason.ok).toBe(false);
    expect(noReason.code).toBe("REASON_REQUIRED");

    const withReason = validateTripTransition("cancel", {
      currentStatus: "locked",
      hostVerified: true,
      hasValidDates: true,
      lineItemCount: 2,
      unvotedPairsCount: 0,
      hasAcknowledgedPayments: true,
      cancellationReason: "Weather advisory for Bandarban",
    });
    expect(withReason.ok).toBe(true);
    expect(withReason.nextStatus).toBe("cancelled");
    expect(withReason.requiresSettlement).toBe(true);
  });

  it("blocks kicking a member in locked state if they have acknowledged notices", () => {
    expect(canKickMember("locked", true).ok).toBe(false);
    expect(canKickMember("locked", false).ok).toBe(true);
    expect(canKickMember("in_progress", false).ok).toBe(false);
  });
});

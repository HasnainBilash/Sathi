import { describe, it, expect } from "vitest";
import {
  areTripRatingsVisible,
  getRatingWindowEnd,
  RATING_WINDOW_DAYS,
} from "./recompute";

describe("reputation rating visibility", () => {
  it("computes the 7-day rating window end accurately", () => {
    const start = new Date("2026-12-01T00:00:00Z");
    const end = getRatingWindowEnd(start);
    expect(end.getTime() - start.getTime()).toBe(
      RATING_WINDOW_DAYS * 24 * 60 * 60 * 1000
    );
  });

  it("keeps ratings hidden before 7 days if not all members submitted", () => {
    const completedAt = new Date("2026-12-01T00:00:00Z");
    const now = new Date("2026-12-03T00:00:00Z");
    // 3 members require 3 * 2 = 6 rating pairs
    expect(areTripRatingsVisible(completedAt, 3, 4, now)).toBe(false);
  });

  it("reveals ratings early once all members submit", () => {
    const completedAt = new Date("2026-12-01T00:00:00Z");
    const now = new Date("2026-12-02T00:00:00Z");
    expect(areTripRatingsVisible(completedAt, 3, 6, now)).toBe(true);
  });

  it("reveals ratings after the 7-day window closes", () => {
    const completedAt = new Date("2026-12-01T00:00:00Z");
    const now = new Date("2026-12-09T00:00:00Z");
    expect(areTripRatingsVisible(completedAt, 3, 1, now)).toBe(true);
  });

  it("returns false when trip has no completedAt", () => {
    expect(areTripRatingsVisible(null, 3, 6, new Date())).toBe(false);
  });
});

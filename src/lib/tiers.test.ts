import { describe, it, expect } from "vitest";
import { canCreateActiveTrip, getTierLimits, remainingAiCredits } from "./tiers";

describe("subscription tier limits", () => {
  it("caps free tier at 2 active trips and 3 AI credits", () => {
    const free = getTierLimits("free");
    expect(free.maxActiveTrips).toBe(2);
    expect(free.monthlyAiCredits).toBe(3);
    expect(canCreateActiveTrip("free", 0)).toBe(true);
    expect(canCreateActiveTrip("free", 1)).toBe(true);
    expect(canCreateActiveTrip("free", 2)).toBe(false);
    expect(remainingAiCredits("free", 2)).toBe(1);
    expect(remainingAiCredits("free", 5)).toBe(0);
  });

  it("allows unlimited active trips on pro tier", () => {
    expect(canCreateActiveTrip("pro", 100)).toBe(true);
    expect(remainingAiCredits("pro", 10)).toBe(90);
  });

  it("enforces plus tier limits", () => {
    expect(canCreateActiveTrip("plus", 5)).toBe(true);
    expect(canCreateActiveTrip("plus", 6)).toBe(false);
    expect(remainingAiCredits("plus", 20)).toBe(0);
  });
});

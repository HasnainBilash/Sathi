import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import {
  getStartOfMonth,
  getTierLimits,
  remainingAiCredits,
} from "@/lib/tiers";
import { generateAiItinerary } from "@/lib/ai/planner";

export async function GET() {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { subscriptionTier: true },
  });
  const tier = dbUser?.subscriptionTier ?? "free";
  const used = await prisma.aiUsageLog.count({
    where: { userId: user.id, createdAt: { gte: getStartOfMonth() } },
  });
  const limits = getTierLimits(tier);

  return NextResponse.json({
    tier,
    tierLabel: limits.label,
    monthlyLimit: limits.monthlyAiCredits,
    usedThisMonth: used,
    remaining: remainingAiCredits(tier, used),
    maxActiveTrips: limits.maxActiveTrips,
  });
}

export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { destination, days, groupSize, prompt, existingItems } =
      await req.json();

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { subscriptionTier: true },
    });
    const tier = dbUser?.subscriptionTier ?? "free";
    const limits = getTierLimits(tier);
    const used = await prisma.aiUsageLog.count({
      where: { userId: user.id, createdAt: { gte: getStartOfMonth() } },
    });

    if (remainingAiCredits(tier, used) <= 0) {
      return NextResponse.json(
        {
          error: `Monthly AI credit limit reached (${limits.monthlyAiCredits}/${limits.monthlyAiCredits} used on ${limits.label} plan). You can continue editing items manually or upgrade your plan.`,
          code: "AI_CREDIT_LIMIT_REACHED",
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const plan = await generateAiItinerary({
      destination: String(destination || ""),
      days: Number(days) || 3,
      groupSize: Number(groupSize) || 6,
      prompt: String(prompt || ""),
      existingItems: Array.isArray(existingItems) ? existingItems : undefined,
    });

    await prisma.aiUsageLog.create({
      data: {
        userId: user.id,
        action: existingItems?.length ? "chat_edit" : "generate_plan",
        tokensUsed: plan.tokensUsed,
      },
    });

    return NextResponse.json({
      plan,
      remaining: remainingAiCredits(tier, used + 1),
      monthlyLimit: limits.monthlyAiCredits,
      tierLabel: limits.label,
    });
  } catch (err) {
    console.error("AI draft plan error:", err);
    return NextResponse.json(
      { error: "Failed to generate AI itinerary" },
      { status: 500 }
    );
  }
}

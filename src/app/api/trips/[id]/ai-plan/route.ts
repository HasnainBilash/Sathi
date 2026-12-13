import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import {
  getStartOfMonth,
  getTierLimits,
  remainingAiCredits,
} from "@/lib/tiers";
import { generateAiItinerary } from "@/lib/ai/planner";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId } = await context.params;
    const { prompt, action = "generate_plan", apply = false } = await req.json();

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        host: { select: { subscriptionTier: true } },
        lineItems: {
          where: { status: { notIn: ["superseded", "cancelled"] } },
        },
      },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }
    if (trip.hostId !== user.id) {
      return NextResponse.json(
        { error: "Only the trip host can use the AI planner" },
        { status: 403 }
      );
    }

    const tier = trip.host.subscriptionTier ?? "free";
    const limits = getTierLimits(tier);
    const used = await prisma.aiUsageLog.count({
      where: { userId: user.id, createdAt: { gte: getStartOfMonth() } },
    });

    if (remainingAiCredits(tier, used) <= 0) {
      return NextResponse.json(
        {
          error: `Monthly AI credit limit reached (${limits.monthlyAiCredits}/${limits.monthlyAiCredits} used on ${limits.label} plan). Continue editing manually or upgrade.`,
          code: "AI_CREDIT_LIMIT_REACHED",
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const destText = Array.isArray(trip.destination)
      ? trip.destination.join(", ")
      : String(trip.destination);
    const msPerDay = 1000 * 60 * 60 * 24;
    const days = Math.max(
      1,
      Math.round((trip.endDate.getTime() - trip.startDate.getTime()) / msPerDay) + 1
    );

    const plan = await generateAiItinerary({
      destination: destText,
      days,
      groupSize: trip.maxMembers || 6,
      prompt: String(prompt || ""),
      existingItems:
        action === "chat_edit"
          ? trip.lineItems.map((i) => ({
              title: i.title,
              category: i.category,
              estimatedTotal: Number(i.estimatedTotal),
            }))
          : undefined,
    });

    await prisma.aiUsageLog.create({
      data: {
        userId: user.id,
        tripId: trip.id,
        action: action === "chat_edit" ? "chat_edit" : "generate_plan",
        tokensUsed: plan.tokensUsed,
      },
    });

    if (apply && trip.status === "draft") {
      await prisma.lineItem.createMany({
        data: plan.items.map((item) => ({
          tripId: trip.id,
          title: item.title,
          description: `${item.note} (Confidence: ${item.confidence}, Range: ৳${item.rangeMin.toLocaleString()}-৳${item.rangeMax.toLocaleString()})`,
          category: item.category,
          dayNumber: item.dayNumber,
          estimatedTotal: item.estimatedTotal,
          status: "approved",
          createdBy: user.id,
          approvedBy: user.id,
        })),
      });
    }

    return NextResponse.json({
      plan,
      applied: Boolean(apply && trip.status === "draft"),
      remaining: remainingAiCredits(tier, used + 1),
      monthlyLimit: limits.monthlyAiCredits,
    });
  } catch (err) {
    console.error("Trip AI plan error:", err);
    return NextResponse.json(
      { error: "Failed to run AI planner" },
      { status: 500 }
    );
  }
}

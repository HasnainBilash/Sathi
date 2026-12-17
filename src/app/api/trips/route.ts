import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { canCreateActiveTrip, getTierLimits } from "@/lib/tiers";
import type { LineItemCategory } from "@prisma/client";

// A short-lived feed cache keeps repeat browsing fast without serving stale
// pricing for long. The key includes auth visibility so preview/truncated host
// names can never leak between audiences.
type TripsFeedCache = { key: string; data: unknown; expires: number };
// Store on globalThis so dev module reloads don't drop the warm feed.
const globalForTrips = globalThis as unknown as { tripsFeedCache?: TripsFeedCache };
let tripsFeedCache = globalForTrips.tripsFeedCache ?? null;

// GET /api/trips — browse published/forming trips (unverified users get browse-only summary)
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const isVerified = session?.user?.kycStatus === "verified";

    const { searchParams } = new URL(req.url);
    const destination = searchParams.get("destination")?.trim().toLowerCase();
    const gender = searchParams.get("gender");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const minBudget = searchParams.get("minBudget");
    const maxBudget = searchParams.get("maxBudget");
    const minHostRating = searchParams.get("minHostRating");

    const cacheKey = JSON.stringify({
      isVerified,
      destination,
      gender,
      startDate,
      endDate,
      minBudget,
      maxBudget,
      minHostRating,
    });
    if (tripsFeedCache && tripsFeedCache.expires > Date.now() && tripsFeedCache.key === cacheKey) {
      return NextResponse.json(tripsFeedCache.data, {
        headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
      });
    }

    const trips = await prisma.trip.findMany({
      where: {
        status: { in: ["published", "forming"] },
        ...(gender && ["mixed", "women_only", "men_only"].includes(gender)
          ? { genderPreference: gender as "mixed" | "women_only" | "men_only" }
          : {}),
        ...(startDate ? { startDate: { gte: new Date(startDate) } } : {}),
        ...(endDate ? { endDate: { lte: new Date(endDate) } } : {}),
      },
      include: {
        host: {
          select: {
            id: true,
            fullName: true,
            kycStatus: true,
            reputation: {
              select: { avgRating: true, tripsCompleted: true },
            },
          },
        },
        members: {
          where: { voidedAt: null },
          select: { id: true },
        },
        lineItems: {
          where: { status: { in: ["approved", "proposed"] } },
          select: { estimatedTotal: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const minB = minBudget ? Number(minBudget) : null;
    const maxB = maxBudget ? Number(maxBudget) : null;
    const minR = minHostRating ? Number(minHostRating) : null;

    const payload = trips
      .map((t) => {
        const totalEstimated = t.lineItems.reduce(
          (sum, item) => sum + Number(item.estimatedTotal),
          0
        );
        const memberCount = t.members.length || 1;
        // Divide by the advertised capacity when it is known, otherwise by the
        // current roster. Dividing by 1 for a host-only draft made per-person
        // prices look absurdly high.
        const capacity = Math.max(t.maxMembers ?? 0, memberCount, 1);
        const estimatedPerPerson = Math.round(totalEstimated / capacity);
        const avgRating = t.host.reputation
          ? Number(t.host.reputation.avgRating)
          : 0;

        return {
          id: t.id,
          title: t.title,
          destination: t.destination,
          startDate: t.startDate,
          endDate: t.endDate,
          maxMembers: t.maxMembers,
          budgetMin: t.budgetMin ? Number(t.budgetMin) : null,
          budgetMax: t.budgetMax ? Number(t.budgetMax) : null,
          genderPreference: t.genderPreference,
          status: t.status,
          memberCount,
          spotsLeft: Math.max(0, (t.maxMembers ?? memberCount) - memberCount),
          estimatedPerPerson,
          host: {
            id: t.host.id,
            fullName: isVerified
              ? t.host.fullName
              : `${t.host.fullName.split(" ")[0]}`,
            kycStatus: t.host.kycStatus,
            avgRating,
            tripsCompleted: t.host.reputation?.tripsCompleted ?? 0,
          },
          previewOnly: !isVerified,
        };
      })
      .filter((t) => {
        if (destination) {
          const matchesDest =
            JSON.stringify(t.destination).toLowerCase().includes(destination) ||
            t.title.toLowerCase().includes(destination);
          if (!matchesDest) return false;
        }
        if (minB !== null && t.estimatedPerPerson < minB) return false;
        if (maxB !== null && t.estimatedPerPerson > maxB) return false;
        if (minR !== null && t.host.avgRating < minR) return false;
        return true;
      });

    const body = { trips: payload, isVerified };
    tripsFeedCache = { key: cacheKey, data: body, expires: Date.now() + 15_000 };
    globalForTrips.tripsFeedCache = tripsFeedCache;
    return NextResponse.json(body, {
      headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("Error fetching trips:", error);
    return NextResponse.json(
      { error: "Failed to fetch trips" },
      { status: 500 }
    );
  }
}

// POST /api/trips — create a DRAFT trip (Verified KYC required)
export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    // Subscription tier gate: enforce max active hosted trips (never paywalls KYC/joining)
    const dbHost = await prisma.user.findUnique({
      where: { id: user.id },
      select: { subscriptionTier: true },
    });
    const tier = dbHost?.subscriptionTier ?? "free";
    const activeHostedCount = await prisma.trip.count({
      where: {
        hostId: user.id,
        status: { in: ["draft", "published", "forming", "locked", "in_progress"] },
      },
    });
    if (!canCreateActiveTrip(tier, activeHostedCount)) {
      const limits = getTierLimits(tier);
      return NextResponse.json(
        {
          error: `Active trip limit reached (${activeHostedCount}/${limits.maxActiveTrips} on ${limits.label} plan). Complete or cancel an existing trip or upgrade.`,
          code: "ACTIVE_TRIP_LIMIT_REACHED",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      title,
      destination,
      startDate,
      endDate,
      maxMembers,
      budgetMin,
      budgetMax,
      genderPreference,
      joinDeadline,
      paymentAckDeadlineHours,
      lineItems,
    } = body;

    if (!title || !destination || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Title, destination, startDate, and endDate are required" },
        { status: 400 }
      );
    }

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (parsedStart > parsedEnd) {
      return NextResponse.json(
        { error: "Start date must be on or before end date" },
        { status: 400 }
      );
    }

    const parsedJoinDeadline = joinDeadline
      ? new Date(joinDeadline)
      : new Date(parsedStart.getTime() - 48 * 60 * 60 * 1000);

    const validCategories: LineItemCategory[] = [
      "transport",
      "accommodation",
      "food",
      "activity",
      "other",
    ];

    const trip = await prisma.$transaction(async (tx) => {
      const created = await tx.trip.create({
        data: {
          hostId: user.id,
          title: String(title).trim(),
          destination: Array.isArray(destination) ? destination : [destination],
          startDate: parsedStart,
          endDate: parsedEnd,
          maxMembers: maxMembers ? Number(maxMembers) : null,
          budgetMin: budgetMin ? Number(budgetMin) : null,
          budgetMax: budgetMax ? Number(budgetMax) : null,
          genderPreference: ["mixed", "women_only", "men_only"].includes(
            genderPreference
          )
            ? genderPreference
            : "mixed",
          status: "draft",
          joinDeadline: parsedJoinDeadline,
          paymentAckDeadlineHours: paymentAckDeadlineHours
            ? Number(paymentAckDeadlineHours)
            : 48,
        },
      });

      await tx.tripMember.create({
        data: {
          tripId: created.id,
          userId: user.id,
          role: "host",
        },
      });

      if (Array.isArray(lineItems) && lineItems.length > 0) {
        for (const item of lineItems) {
          if (!item.title || item.estimatedTotal === undefined) continue;
          const cat: LineItemCategory = validCategories.includes(item.category)
            ? item.category
            : "other";
          const createdItem = await tx.lineItem.create({
            data: {
              tripId: created.id,
              title: String(item.title).trim(),
              description: item.description ? String(item.description) : null,
              category: cat,
              dayNumber: item.dayNumber ? Number(item.dayNumber) : null,
              estimatedTotal: Number(item.estimatedTotal),
              status: "approved",
              createdBy: user.id,
              approvedBy: user.id,
            },
          });

          // Default host participation to 'share'
          await tx.lineItemParticipation.create({
            data: {
              lineItemId: createdItem.id,
              userId: user.id,
              mode: "share",
            },
          });
        }
      }

      return created;
    });

    return NextResponse.json({ trip }, { status: 201 });
  } catch (error) {
    console.error("Error creating trip:", error);
    return NextResponse.json(
      { error: "Failed to create trip" },
      { status: 500 }
    );
  }
}

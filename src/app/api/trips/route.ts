import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireVerifiedUser } from "@/lib/auth/guards";

// GET /api/trips — browse published/forming trips (unverified users get browse-only summary)
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const isVerified = session?.user?.kycStatus === "verified";

    const { searchParams } = new URL(req.url);
    const destination = searchParams.get("destination")?.trim().toLowerCase();
    const gender = searchParams.get("gender");

    const trips = await prisma.trip.findMany({
      where: {
        status: { in: ["published", "forming"] },
        ...(gender && ["mixed", "women_only", "men_only"].includes(gender)
          ? { genderPreference: gender as "mixed" | "women_only" | "men_only" }
          : {}),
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
          where: { status: "approved" },
          select: { estimatedTotal: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = destination
      ? trips.filter((t) =>
          JSON.stringify(t.destination).toLowerCase().includes(destination) ||
          t.title.toLowerCase().includes(destination)
        )
      : trips;

    const payload = filtered.map((t) => {
      const totalEstimated = t.lineItems.reduce(
        (sum, item) => sum + Number(item.estimatedTotal),
        0
      );
      const memberCount = t.members.length || 1;
      const estimatedPerPerson = Math.round(totalEstimated / memberCount);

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
        estimatedPerPerson,
        host: {
          id: t.host.id,
          fullName: isVerified ? t.host.fullName : `${t.host.fullName.split(" ")[0]}`,
          kycStatus: t.host.kycStatus,
          avgRating: t.host.reputation ? Number(t.host.reputation.avgRating) : 0,
          tripsCompleted: t.host.reputation?.tripsCompleted ?? 0,
        },
        previewOnly: !isVerified,
      };
    });

    return NextResponse.json({ trips: payload, isVerified });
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
    } = body;

    if (!title || !destination || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Title, destination, startDate, and endDate are required" },
        { status: 400 }
      );
    }

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    const parsedJoinDeadline = joinDeadline
      ? new Date(joinDeadline)
      : new Date(parsedStart.getTime() - 48 * 60 * 60 * 1000);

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
        },
      });

      await tx.tripMember.create({
        data: {
          tripId: created.id,
          userId: user.id,
          role: "host",
        },
      });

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

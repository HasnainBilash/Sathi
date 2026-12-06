import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, user } = await requireSessionUser();
  if (error || !user) return error!;

  const hostedTrips = await prisma.trip.findMany({
    where: { hostId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const memberships = await prisma.tripMember.findMany({
    where: { userId: user.id, voidedAt: null, trip: { hostId: { not: user.id } } },
    include: { trip: true },
    orderBy: { joinedAt: "desc" },
  });

  return NextResponse.json({
    hostedTrips,
    joinedTrips: memberships.map((m) => m.trip),
  });
}

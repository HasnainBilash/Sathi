import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { calculateTripCosts } from "@/lib/ledger/costs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const { id: tripId } = await context.params;

  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      members: {
        where: { voidedAt: null },
        include: { user: { select: { id: true, fullName: true } } },
        orderBy: { joinedAt: "asc" },
      },
      lineItems: {
        where: { status: { in: ["approved", "locked"] } },
        include: {
          participations: {
            where: { voidedAt: null },
          },
        },
      },
    },
  });

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const isMember = trip.members.some((m) => m.userId === user.id);
  if (!isMember) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }

  const costs = calculateTripCosts(
    trip.lineItems.map((li) => ({
      id: li.id,
      title: li.title,
      estimatedTotal: Number(li.estimatedTotal),
      actualTotal: li.actualTotal !== null ? Number(li.actualTotal) : null,
      status: li.status,
      participations: li.participations.map((p) => ({
        userId: p.userId,
        mode: p.mode,
        individualBudget:
          p.individualBudget !== null ? Number(p.individualBudget) : null,
        voidedAt: p.voidedAt,
      })),
    })),
    trip.members.map((m) => ({
      userId: m.userId,
      fullName: m.user.fullName,
      joinedAt: m.joinedAt,
    }))
  );

  return NextResponse.json({ costs });
}

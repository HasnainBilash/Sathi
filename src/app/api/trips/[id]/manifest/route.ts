import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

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
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              kycStatus: true,
              emergencyContact: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const isMember = trip.members.some((m) => m.userId === user.id);
  if (!isMember) {
    return NextResponse.json(
      { error: "Only active trip members can view the manifest" },
      { status: 403 }
    );
  }

  if (
    !["locked", "in_progress", "completed", "settled", "archived"].includes(
      trip.status
    )
  ) {
    return NextResponse.json(
      { error: "Trip manifest is generated once the roster is locked" },
      { status: 409 }
    );
  }

  return NextResponse.json({
    manifest: {
      tripId: trip.id,
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      status: trip.status,
      lockedAt: trip.lockedAt,
      participants: trip.members.map((m) => ({
        fullName: m.user.fullName,
        role: m.role,
        kycStatus: m.user.kycStatus,
        phone: m.user.phone,
        emergencyContact: m.user.emergencyContact,
      })),
    },
  });
}

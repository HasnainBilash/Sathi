import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const isVerified = session?.user?.kycStatus === "verified";
  const { id } = await context.params;

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, fullName: true, kycStatus: true } },
      members: { where: { voidedAt: null }, select: { userId: true, role: true } },
    },
  });

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  return NextResponse.json({
    trip: {
      ...trip,
      host: {
        ...trip.host,
        fullName: isVerified ? trip.host.fullName : trip.host.fullName.split(" ")[0],
      },
      previewOnly: !isVerified,
    },
  });
}

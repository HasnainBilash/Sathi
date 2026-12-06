import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth/guards";

export async function GET() {
  const { error, user } = await requireSessionUser();
  if (error || !user) return error!;

  const latest = await prisma.kycSubmission.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      documentType: true,
      status: true,
      rejectionReason: true,
      reviewedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    kycStatus: user.kycStatus,
    latestSubmission: latest,
  });
}

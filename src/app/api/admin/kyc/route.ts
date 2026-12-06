import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const submissions = await prisma.kycSubmission.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      documentType: true,
      documentFrontUrl: true,
      documentBackUrl: true,
      selfieUrl: true,
      status: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          gender: true,
        },
      },
    },
  });

  return NextResponse.json({ submissions });
}

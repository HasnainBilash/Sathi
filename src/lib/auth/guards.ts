import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireSessionUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      user: null,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      kycStatus: true,
      bannedAt: true,
      suspendedAt: true,
    },
  });

  if (!user || user.bannedAt) {
    return {
      error: NextResponse.json({ error: "Account unavailable" }, { status: 403 }),
      user: null,
    };
  }

  return { error: null, user };
}

export async function requireVerifiedUser() {
  const { error, user } = await requireSessionUser();
  if (error || !user) return { error, user: null };

  if (user.kycStatus !== "verified") {
    return {
      error: NextResponse.json(
        {
          error: "KYC verification required to perform this action",
          code: "KYC_REQUIRED",
          kycStatus: user.kycStatus,
        },
        { status: 403 }
      ),
      user: null,
    };
  }

  return { error: null, user };
}

export async function requireAdminUser() {
  const { error, user } = await requireSessionUser();
  if (error || !user) return { error, user: null };

  if (user.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Admin access required" }, { status: 403 }),
      user: null,
    };
  }

  return { error: null, user };
}

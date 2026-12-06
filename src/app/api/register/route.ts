import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const { fullName, name, email, password, phone, gender } = await req.json();
    const resolvedName = (fullName || name || "").trim();
    const normalizedEmail = (email || "").trim().toLowerCase();
    const normalizedPhone = (phone || "").trim();

    if (!resolvedName || !normalizedEmail || !password || !normalizedPhone) {
      return NextResponse.json(
        { error: "Full name, email, phone, and password are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { phone: normalizedPhone }],
      },
      select: { id: true, email: true, phone: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.email === normalizedEmail
              ? "An account with this email already exists"
              : "An account with this phone number already exists",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: resolvedName,
          email: normalizedEmail,
          phone: normalizedPhone,
          phoneVerifiedAt: new Date(), // Dev/Phase-1 OTP simulated; SMS provider wired in prod
          passwordHash,
          gender: ["male", "female", "other", "prefer_not_to_say"].includes(
            gender
          )
            ? gender
            : "prefer_not_to_say",
          kycStatus: "unverified",
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          kycStatus: true,
        },
      });

      await tx.userReputation.create({
        data: { userId: created.id },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Account created successfully",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

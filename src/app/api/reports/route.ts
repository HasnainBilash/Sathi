import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";
import type { ReportTargetType } from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { targetType, targetId, reason } = await req.json();
    const validTypes: ReportTargetType[] = ["user", "trip", "payment_notice"];
    if (!validTypes.includes(targetType)) {
      return NextResponse.json(
        { error: "Invalid targetType" },
        { status: 400 }
      );
    }
    if (!targetId || typeof targetId !== "string") {
      return NextResponse.json(
        { error: "targetId is required" },
        { status: 400 }
      );
    }
    if (!reason || String(reason).trim().length < 5) {
      return NextResponse.json(
        { error: "Please provide a reason (at least 5 characters)" },
        { status: 400 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType,
        targetId,
        reason: String(reason).trim(),
        status: "pending",
      },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("Create report error:", err);
    return NextResponse.json(
      { error: "Failed to submit report" },
      { status: 500 }
    );
  }
}

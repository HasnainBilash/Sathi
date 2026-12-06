import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user: admin } = await requireAdminUser();
    if (error || !admin) return error!;

    const { id } = await context.params;
    const { decision, rejectionReason } = await req.json();

    if (decision !== "approved" && decision !== "rejected") {
      return NextResponse.json(
        { error: "Decision must be 'approved' or 'rejected'" },
        { status: 400 }
      );
    }

    if (decision === "rejected" && !String(rejectionReason || "").trim()) {
      return NextResponse.json(
        { error: "Rejection reason is required when rejecting KYC" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.kycSubmission.findUnique({
        where: { id },
        select: { id: true, userId: true, status: true },
      });

      if (!existing) {
        return { notFound: true as const };
      }

      if (existing.status !== "pending") {
        return { alreadyReviewed: true as const };
      }

      const now = new Date();
      const updated = await tx.kycSubmission.update({
        where: { id },
        data: {
          status: decision,
          reviewedBy: admin.id,
          reviewedAt: now,
          rejectionReason:
            decision === "rejected" ? String(rejectionReason).trim() : null,
        },
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          kycStatus: decision === "approved" ? "verified" : "rejected",
          kycVerifiedAt: decision === "approved" ? now : null,
        },
      });

      return { updated };
    });

    if ("notFound" in result) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }
    if ("alreadyReviewed" in result) {
      return NextResponse.json(
        { error: "Submission has already been reviewed" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: `KYC submission ${decision}`,
      submission: result.updated,
    });
  } catch (err) {
    console.error("Admin KYC review error:", err);
    return NextResponse.json(
      { error: "Failed to review KYC submission" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";
import type { ReportStatus } from "@prisma/client";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { error, user: admin } = await requireAdminUser();
    if (error || !admin) return error!;

    const { id } = await context.params;
    const { status } = (await req.json()) as { status: ReportStatus };
    const allowed: ReportStatus[] = ["reviewed", "actioned", "dismissed"];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        { error: "Status must be reviewed, actioned, or dismissed" },
        { status: 400 }
      );
    }

    const updated = await prisma.report.update({
      where: { id },
      data: {
        status,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
      },
    });

    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error("Admin report update error:", err);
    return NextResponse.json(
      { error: "Failed to update report" },
      { status: 500 }
    );
  }
}

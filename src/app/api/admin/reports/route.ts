import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const reports = await prisma.report.findMany({
    include: {
      reporter: { select: { id: true, fullName: true, email: true } },
      reviewer: { select: { id: true, fullName: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  return NextResponse.json({ reports });
}

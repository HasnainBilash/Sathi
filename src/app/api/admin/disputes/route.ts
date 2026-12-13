import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const disputes = await prisma.paymentNotice.findMany({
    where: {
      status: "disputed",
      events: { some: { eventType: "dispute_escalated" } },
    },
    include: {
      trip: { select: { id: true, title: true } },
      payer: { select: { id: true, fullName: true, email: true } },
      events: {
        include: { actor: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    disputes: disputes.map((d) => ({
      ...d,
      amount: Number(d.amount),
    })),
  });
}

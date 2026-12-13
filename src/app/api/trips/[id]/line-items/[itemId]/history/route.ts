import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const { id: tripId, itemId } = await context.params;

  const membership = await prisma.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId: user.id } },
  });
  if (!membership || membership.voidedAt) {
    return NextResponse.json({ error: "Members only" }, { status: 403 });
  }

  const history = [];
  let cursorId: string | null = itemId;

  while (cursorId) {
    const row: {
      id: string;
      tripId: string;
      title: string;
      estimatedTotal: unknown;
      actualTotal: unknown;
      version: number;
      status: string;
      supersedesId: string | null;
      createdAt: Date;
      creator: { id: string; fullName: string };
    } | null = await prisma.lineItem.findUnique({
      where: { id: cursorId },
      select: {
        id: true,
        tripId: true,
        title: true,
        estimatedTotal: true,
        actualTotal: true,
        version: true,
        status: true,
        supersedesId: true,
        createdAt: true,
        creator: { select: { id: true, fullName: true } },
      },
    });

    if (!row || row.tripId !== tripId) break;
    history.push({
      ...row,
      estimatedTotal: Number(row.estimatedTotal),
      actualTotal: row.actualTotal !== null ? Number(row.actualTotal) : null,
    });
    cursorId = row.supersedesId;
  }

  return NextResponse.json({ history });
}

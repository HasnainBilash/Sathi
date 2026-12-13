import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, itemId } = await context.params;
    const { body } = await req.json();

    if (!body || !String(body).trim()) {
      return NextResponse.json(
        { error: "Comment body is required" },
        { status: 400 }
      );
    }

    const membership = await prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
    });
    if (!membership || membership.voidedAt) {
      return NextResponse.json({ error: "Members only" }, { status: 403 });
    }

    const comment = await prisma.lineItemComment.create({
      data: {
        lineItemId: itemId,
        userId: user.id,
        body: String(body).trim(),
      },
      include: {
        user: { select: { id: true, fullName: true } },
      },
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    console.error("Comment error:", err);
    return NextResponse.json(
      { error: "Failed to add comment" },
      { status: 500 }
    );
  }
}

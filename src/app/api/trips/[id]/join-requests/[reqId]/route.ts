import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireVerifiedUser } from "@/lib/auth/guards";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; reqId: string }> }
) {
  try {
    const { error, user } = await requireVerifiedUser();
    if (error || !user) return error!;

    const { id: tripId, reqId } = await context.params;
    const { decision } = await req.json();

    if (decision !== "accept" && decision !== "reject") {
      return NextResponse.json(
        { error: "Decision must be 'accept' or 'reject'" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM trips WHERE id = ${tripId}::uuid FOR UPDATE`;

      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: {
          members: { where: { voidedAt: null }, select: { userId: true } },
        },
      });

      if (!trip) return { status: 404, body: { error: "Trip not found" } };
      if (trip.hostId !== user.id) {
        return { status: 403, body: { error: "Host access required" } };
      }

      const joinReq = await tx.joinRequest.findUnique({
        where: { id: reqId },
      });
      if (!joinReq || joinReq.tripId !== tripId) {
        return { status: 404, body: { error: "Join request not found" } };
      }
      if (joinReq.status !== "pending") {
        return {
          status: 409,
          body: { error: "Join request already responded to" },
        };
      }

      if (decision === "accept") {
        if (!["published", "forming"].includes(trip.status)) {
          return {
            status: 409,
            body: { error: "Trip is no longer accepting members" },
          };
        }
        if (trip.maxMembers && trip.members.length >= trip.maxMembers) {
          return {
            status: 409,
            body: { error: "Trip has reached maximum capacity" },
          };
        }

        // Upsert member in case they previously left/were voided
        await tx.tripMember.upsert({
          where: { tripId_userId: { tripId, userId: joinReq.userId } },
          create: { tripId, userId: joinReq.userId, role: "member" },
          update: { voidedAt: null, voidReason: null, joinedAt: new Date() },
        });

        if (trip.status === "published") {
          await tx.trip.update({
            where: { id: tripId },
            data: { status: "forming" },
          });
        }
      }

      const updated = await tx.joinRequest.update({
        where: { id: reqId },
        data: {
          status: decision === "accept" ? "accepted" : "rejected",
          respondedAt: new Date(),
          respondedBy: user.id,
        },
      });

      return { status: 200, body: { joinRequest: updated } };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Respond join request error:", err);
    return NextResponse.json(
      { error: "Failed to respond to join request" },
      { status: 500 }
    );
  }
}

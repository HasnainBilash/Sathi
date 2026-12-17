import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getCached, invalidateCache, setCached } from "@/lib/route-cache";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const viewerId = session?.user?.id ?? null;
  const isVerified = session?.user?.kycStatus === "verified";
  const { id } = await context.params;

  // Cache per viewer: draft/locked visibility and member-only rosters depend on
  // the caller. `fresh=1` is used after mutations so the workspace never reads
  // a stale version of a trip it just changed.
  const cacheKey = `trip-detail:${viewerId ?? "anon"}:${id}`;
  const fresh = req.nextUrl.searchParams.has("fresh");
  if (!fresh) {
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      return NextResponse.json(
        { trip: cached },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }
  }

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      host: {
        select: {
          id: true,
          fullName: true,
          kycStatus: true,
          reputation: true,
        },
      },
      members: {
        where: { voidedAt: null },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              kycStatus: true,
              gender: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
      lineItems: {
        where: { status: { in: ["approved", "locked", "proposed"] } },
        orderBy: [{ dayNumber: "asc" }, { createdAt: "asc" }],
        include: {
          participations: {
            where: { voidedAt: null },
            select: {
              userId: true,
              mode: true,
              individualBudget: true,
              votedAt: true,
            },
          },
          comments: {
            include: { user: { select: { id: true, fullName: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
      },
      addRequests: {
        where: { status: "pending" },
        include: { requester: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const activeMembership = viewerId
    ? trip.members.find((m) => m.userId === viewerId)
    : undefined;
  const isMember = Boolean(activeMembership);
  const isHost = trip.hostId === viewerId;

  // Draft trips are only visible to their host
  if (trip.status === "draft" && !isHost) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Locked+ trips are only visible to members
  if (
    ["locked", "in_progress", "completed", "settled", "archived"].includes(
      trip.status
    ) &&
    !isMember
  ) {
    return NextResponse.json(
      { error: "This trip roster is locked to members only" },
      { status: 403 }
    );
  }

  let joinRequests: unknown[] = [];
  if (isHost) {
    joinRequests = await prisma.joinRequest.findMany({
      where: { tripId: trip.id, status: "pending" },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            kycStatus: true,
            gender: true,
            reputation: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  let myJoinRequest = null;
  if (viewerId && !isMember) {
    myJoinRequest = await prisma.joinRequest.findFirst({
      where: { tripId: trip.id, userId: viewerId },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, introMessage: true, createdAt: true },
    });
  }

  const payload = {
    id: trip.id,
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      maxMembers: trip.maxMembers,
      budgetMin: trip.budgetMin ? Number(trip.budgetMin) : null,
      budgetMax: trip.budgetMax ? Number(trip.budgetMax) : null,
      genderPreference: trip.genderPreference,
      status: trip.status,
      joinDeadline: trip.joinDeadline,
      paymentAckDeadlineHours: trip.paymentAckDeadlineHours,
      cancellationReason: trip.cancellationReason,
      host: {
        id: trip.host.id,
        fullName: isVerified
          ? trip.host.fullName
          : trip.host.fullName.split(" ")[0],
        kycStatus: trip.host.kycStatus,
        reputation: trip.host.reputation,
      },
      memberCount: trip.members.length,
      members: isMember
        ? trip.members.map((m) => ({
            userId: m.userId,
            role: m.role,
            joinedAt: m.joinedAt,
            user: m.user,
          }))
        : [],
      lineItems: isVerified
        ? trip.lineItems.map((li) => ({
            id: li.id,
            title: li.title,
            description: li.description,
            category: li.category,
            dayNumber: li.dayNumber,
            estimatedTotal: Number(li.estimatedTotal),
            actualTotal: li.actualTotal ? Number(li.actualTotal) : null,
            status: li.status,
            version: li.version,
            participations: isMember ? li.participations : [],
            comments: isMember ? li.comments : [],
          }))
        : [],
      addRequests: isMember ? trip.addRequests : [],
      joinRequests,
      myJoinRequest,
      viewerRole: activeMembership?.role ?? null,
      isMember,
      isHost,
      previewOnly: !isVerified,
  };

  if (!fresh) setCached(cacheKey, 10_000, payload);
  return NextResponse.json(
    { trip: payload },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireVerifiedUser();
  if (error || !user) return error!;

  const { id } = await context.params;
  const body = await req.json();

  const trip = await prisma.trip.findUnique({ where: { id } });
  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }
  if (trip.hostId !== user.id) {
    return NextResponse.json({ error: "Host access required" }, { status: 403 });
  }
  if (!["draft", "published", "forming"].includes(trip.status)) {
    return NextResponse.json(
      { error: "Trip details cannot be edited after locking" },
      { status: 409 }
    );
  }

  const updated = await prisma.trip.update({
    where: { id },
    data: {
      ...(body.title ? { title: String(body.title).trim() } : {}),
      ...(body.maxMembers !== undefined
        ? { maxMembers: body.maxMembers ? Number(body.maxMembers) : null }
        : {}),
      ...(body.joinDeadline ? { joinDeadline: new Date(body.joinDeadline) } : {}),
    },
  });

  invalidateCache("trip-detail:");
  invalidateCache("my-trips:");

  return NextResponse.json({ trip: updated });
}

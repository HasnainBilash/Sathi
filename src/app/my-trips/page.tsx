"use client";

import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Compass,
  Calendar,
  MapPin,
  Users,
  PlusCircle,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  UserCheck,
  Sparkles,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import UserAvatar from "@/components/UserAvatar";

type TripCard = {
  id: string;
  title: string;
  destination: string[] | string;
  startDate: string;
  endDate: string;
  maxMembers: number | null;
  status: string;
  memberCount: number;
  pendingJoinRequests: number;
  estimatedPerPerson: number;
  budgetPerPerson: number;
  creator: {
    id: string;
    name: string;
    fullName?: string;
    kycStatus: string;
    avgRating: number;
    tripsCompleted: number;
  };
};

type SentRequest = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  message: string | null;
  trip: {
    id: string;
    title: string;
    destination: string[] | string;
    startDate: string;
    endDate: string;
    status: string;
    hostName: string;
  };
};

type MyTripsData = {
  hostedTrips: TripCard[];
  joinedTrips: TripCard[];
  sentRequests: SentRequest[];
};

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-stone-100 text-stone-700 border-stone-200",
  published: "bg-blue-50 text-blue-800 border-blue-200",
  forming: "bg-amber-50 text-amber-900 border-amber-200",
  locked: "bg-violet-50 text-violet-800 border-violet-200",
  in_progress: "bg-emerald-50 text-emerald-800 border-emerald-200",
  completed: "bg-teal-50 text-teal-800 border-teal-200",
  settled: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  archived: "bg-stone-100 text-stone-600 border-stone-200",
};

function destinationLabel(destination: string[] | string) {
  return Array.isArray(destination) ? destination.join(" → ") : String(destination);
}

function MyTripsContent() {
  const { status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"hosted" | "joined" | "requests">("hosted");
  const [data, setData] = useState<MyTripsData>({
    hostedTrips: [],
    joinedTrips: [],
    sentRequests: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadTrips = useCallback(
    (opts?: { fresh?: boolean; signal?: AbortSignal }) => {
      const fresh = opts?.fresh ?? false;
      const signal = opts?.signal;
      let lastError = "";

      const attempt = (attemptNumber: number): Promise<void> =>
        fetch(`/api/my-trips${fresh ? "?fresh=1" : ""}`, { signal })
          .then((res) => {
            if (!res.ok) {
              throw new Error(
                "Couldn't load your trips. Check your connection and try again."
              );
            }
            return res.json();
          })
          .then((resData) => {
            setData({
              hostedTrips: resData.hostedTrips ?? [],
              joinedTrips: resData.joinedTrips ?? [],
              sentRequests: resData.sentRequests ?? [],
            });
            setError("");
            setLoading(false);
          })
          .catch((err) => {
            if (signal?.aborted) return;
            lastError =
              err instanceof Error ? err.message : "Something went wrong";
            if (attemptNumber < 1) {
              return new Promise<void>((resolve) =>
                setTimeout(() => resolve(attempt(attemptNumber + 1)), 600)
              );
            }
            setError(lastError);
            setLoading(false);
          });

      return attempt(0);
    },
    []
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/my-trips");
      return;
    }
    if (status !== "authenticated") return;

    const controller = new AbortController();
    void loadTrips({ signal: controller.signal });
    return () => controller.abort();
  }, [status, router, loadTrips]);

  const handleCancelRequest = async (reqId: string, tripId: string) => {
    setCancellingId(reqId);
    setError("");
    try {
      const res = await fetch(
        `/api/trips/${tripId}/join-requests/${reqId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Could not cancel request");
      }
      await loadTrips({ fresh: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel request");
    } finally {
      setCancellingId(null);
    }
  };

  if (loading || status === "loading") {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-5">
        <div className="h-8 w-64 rounded-full bg-stone-200/70 animate-pulse" />
        <div className="h-4 w-80 rounded bg-stone-200/60 animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-44 rounded-3xl bg-stone-200/50 animate-pulse" />
          <div className="h-44 rounded-3xl bg-stone-200/50 animate-pulse" />
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") return null;

  const pendingRequestsCount = data.hostedTrips.reduce(
    (acc, trip) => acc + trip.pendingJoinRequests,
    0
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2">
            <Compass size={14} className="text-emerald-600" />
            Travel dashboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            My trips
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Hosted trips, join requests, and the trips you are part of — all in one place.
          </p>
        </div>
        <Link
          href="/trips/new"
          className="btn-shine inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2b6f9e] hover:bg-[#1f5880] text-white text-sm font-bold transition shadow-sm"
        >
          <PlusCircle size={16} />
          Post a new trip
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError("");
              void loadTrips({ fresh: true });
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-stone-200">
        {[
          { id: "hosted" as const, label: "Hosted", count: data.hostedTrips.length },
          { id: "joined" as const, label: "Joined", count: data.joinedTrips.length },
          {
            id: "requests" as const,
            label: "Sent requests",
            count: data.sentRequests.length,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`relative whitespace-nowrap px-4 py-3 text-sm font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === tab.id
                ? "text-emerald-800"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  activeTab === tab.id
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-stone-100 text-stone-600"
                }`}
              >
                {tab.count}
              </span>
            )}
            {activeTab === tab.id && (
              <span className="absolute left-0 right-0 -bottom-px h-0.5 bg-emerald-700" />
            )}
          </button>
        ))}
        {pendingRequestsCount > 0 && activeTab === "hosted" && (
          <span className="ml-auto -mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
            <UserCheck size={13} />
            {pendingRequestsCount} pending request{pendingRequestsCount !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {activeTab === "hosted" && (
        <div className="space-y-4">
          {data.hostedTrips.length === 0 ? (
            <EmptyState
              icon={<Compass size={24} />}
              title="You have not posted any trips yet"
              body="Share a destination, dates, and budget, and verified travelers will request to join and split the costs with you."
              action={{ label: "Post your first trip", href: "/trips/new" }}
            />
          ) : (
            data.hostedTrips.map((trip) => {
              const spotsLeft = Math.max(
                0,
                (trip.maxMembers ?? trip.memberCount) - trip.memberCount
              );
              return (
                <div
                  key={trip.id}
                  className="tilt-card card-paper group rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                            STATUS_STYLES[trip.status] ?? STATUS_STYLES.draft
                          }`}
                        >
                          {trip.status.replace("_", " ")}
                        </span>
                        {trip.pendingJoinRequests > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                            <UserCheck size={13} />
                            {trip.pendingJoinRequests} waiting
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-stone-900 leading-snug">
                        {trip.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                        <span className="flex items-center gap-1 font-medium text-stone-700">
                          <MapPin size={13} className="text-emerald-600" />
                          {destinationLabel(trip.destination)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar size={13} />
                          {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users size={13} />
                          {trip.memberCount}/{trip.maxMembers ?? "—"} members
                          <span className="text-stone-400">·</span>
                          {spotsLeft} spot{spotsLeft === 1 ? "" : "s"} left
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <span className="text-xs text-stone-500">About</span>
                      <span className="text-sm font-black text-stone-900">
                        {formatCurrency(trip.estimatedPerPerson)}
                        <span className="text-[11px] font-normal text-stone-500">
                          /person
                        </span>
                      </span>
                      <Link
                        href={`/trips/${trip.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-800"
                      >
                        Open workspace
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>

                  {trip.pendingJoinRequests > 0 ? (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                      <span className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                        <UserCheck size={16} className="text-amber-700 shrink-0" />
                        You have{averagePlural(trip.pendingJoinRequests)} waiting for your review.
                      </span>
                      <Link
                        href={`/trips/${trip.id}`}
                        className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
                      >
                        Review requests
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center justify-between rounded-2xl border border-stone-100 bg-stone-50/60 px-4 py-3 text-xs text-stone-500">
                      <span>No pending join requests right now.</span>
                      <span className="font-semibold text-emerald-800">
                        Estimated split: {formatCurrency(trip.budgetPerPerson)} / person
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === "joined" && (
        <div className="space-y-4">
          {data.joinedTrips.length === 0 ? (
            <EmptyState
              icon={<Users size={24} />}
              title="You have not joined any trips yet"
              body="Browse verified trips on the board and send a join request to travel with a vetted group."
              action={{ label: "Browse the trip board", href: "/trips" }}
            />
          ) : (
            data.joinedTrips.map((trip) => (
              <div
                key={trip.id}
                className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                          STATUS_STYLES[trip.status] ?? STATUS_STYLES.draft
                        }`}
                      >
                        {trip.status.replace("_", " ")}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                        <UserAvatar
                          name={trip.creator.name}
                          isVerified={trip.creator.kycStatus === "verified"}
                          size="sm"
                        />
                        Hosted by {trip.creator.name}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-stone-900 leading-snug">
                      {trip.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                      <span className="flex items-center gap-1 font-medium text-stone-700">
                        <MapPin size={13} className="text-emerald-600" />
                        {destinationLabel(trip.destination)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={13} />
                        {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users size={13} />
                        {trip.memberCount}/{trip.maxMembers ?? "—"} members
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <span className="text-sm font-black text-stone-900">
                      {formatCurrency(trip.estimatedPerPerson)}
                      <span className="text-[11px] font-normal text-stone-500">
                        /person
                      </span>
                    </span>
                    <Link
                      href={`/trips/${trip.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                    >
                      Open trip workspace
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "requests" && (
        <div className="space-y-4">
          {data.sentRequests.length === 0 ? (
            <EmptyState
              icon={<Clock size={24} />}
              title="No active join requests"
              body="When you request to join a trip, its status will appear here while the host reviews it."
              action={{ label: "Find a trip to join", href: "/trips" }}
            />
          ) : (
            data.sentRequests.map((req) => (
              <div
                key={req.id}
                className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/trips/${req.trip.id}`}
                        className="text-base font-bold text-stone-900 hover:text-emerald-800 transition"
                      >
                        {req.trip.title}
                      </Link>
                      <StatusPill status={req.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                      <span className="flex items-center gap-1 font-medium text-stone-700">
                        <MapPin size={13} className="text-emerald-600" />
                        {destinationLabel(req.trip.destination)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={13} />
                        {formatDate(req.trip.startDate)} – {formatDate(req.trip.endDate)}
                      </span>
                      <span className="flex items-center gap-1">Host: {req.trip.hostName}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    {req.status === "PENDING" && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                        </span>
                        Waiting for host
                      </span>
                    )}
                    {req.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => void handleCancelRequest(req.id, req.trip.id)}
                        disabled={cancellingId === req.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-bold text-stone-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-50"
                      >
                        <XCircle size={13} />
                        {cancellingId === req.id ? "Cancelling..." : "Cancel request"}
                      </button>
                    )}
                  </div>
                </div>
                {req.message && (
                  <p className="mt-3 rounded-xl border border-stone-100 bg-stone-50 px-4 py-3 text-xs italic text-stone-600">
                    &ldquo;{req.message}&rdquo;
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <div className="flex items-center gap-2 rounded-2xl border border-dashed border-stone-300 px-4 py-3 text-xs text-stone-500">
        <Sparkles size={15} className="text-emerald-700 shrink-0" />
        <span>
          Need to review a request or update a trip? Open the trip workspace — hosts can
          accept or decline join requests from there.
        </span>
      </div>
    </div>
  );
}

function averagePlural(count: number) {
  return count === 1 ? "1 request is waiting" : `${count} requests are waiting`;
}

function StatusPill({ status }: { status: SentRequest["status"] }) {
  const styles =
    status === "PENDING"
      ? "bg-amber-50 text-amber-900 border-amber-200"
      : status === "ACCEPTED"
        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
        : "bg-rose-50 text-rose-800 border-rose-200";
  const Icon = status === "ACCEPTED" ? CheckCircle2 : status === "REJECTED" ? XCircle : Clock;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles}`}
    >
      <Icon size={13} />
      {status === "PENDING"
        ? "Pending"
        : status === "ACCEPTED"
          ? "Accepted"
          : "Declined"}
    </span>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="rounded-3xl border border-dashed border-stone-300 bg-white/60 px-6 py-14 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        {icon}
      </div>
      <h3 className="text-base font-bold text-stone-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">{body}</p>
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800"
        >
          {action.label}
          <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

export default function MyTripsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-stone-500">
          Loading your trips...
        </div>
      }
    >
      <MyTripsContent />
    </Suspense>
  );
}

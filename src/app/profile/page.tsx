"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Star,
  MapPin,
  Calendar,
  Compass,
  Award,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowRight,
  BadgeCheck,
} from "lucide-react";
import UserAvatar, { StarRating } from "@/components/UserAvatar";
import { formatCurrency, formatDate } from "@/lib/utils";

type TripItem = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  status: string;
  role: string;
  hostName: string;
  isHost: boolean;
};

type Rating = {
  id: string;
  tripId: string;
  tripTitle: string;
  raterName: string;
  reliability: number;
  communication: number;
  punctuality: number;
  overall: number;
  note: string | null;
  submittedAt: string;
};

type AuditItem = {
  id: string;
  tripId: string;
  tripTitle: string;
  amount: number;
  noticeType: string;
  status: string;
  deadlineAt: string;
  events: Array<{
    id: string;
    eventType: string;
    note: string | null;
    actorName: string;
    createdAt: string;
  }>;
};

type ReputationPayload = {
  user: {
    id: string;
    fullName: string;
    kycStatus: string;
    kycVerifiedAt: string | null;
    subscriptionTier: string;
    createdAt: string;
  };
  reputation: {
    tripsCompleted: number;
    tripsHosted: number;
    tripsCancelledAsHost: number;
    avgRating: number;
    disputesLostAsPayer: number;
    disputesLostAsDisputer: number;
    lastComputedAt: string | null;
  };
  visibleRatings: Rating[];
  ratingCount: number;
  trips: TripItem[];
  canSeeAudit: boolean;
  unresolvedAudit: AuditItem[];
};

const TIER_LABELS: Record<string, string> = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
};

const STATUS_STYLES: Record<string, string> = {
  completed: "bg-teal-50 text-teal-800 border-teal-200",
  settled: "bg-emerald-50 text-emerald-800 border-emerald-200",
  in_progress: "bg-emerald-50 text-emerald-800 border-emerald-200",
  forming: "bg-amber-50 text-amber-900 border-amber-200",
  locked: "bg-violet-50 text-violet-800 border-violet-200",
  published: "bg-blue-50 text-blue-800 border-blue-200",
  draft: "bg-stone-100 text-stone-700 border-stone-200",
  cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  archived: "bg-stone-100 text-stone-600 border-stone-200",
};

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<ReputationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/profile");
      return;
    }
    if (status !== "authenticated" || !session?.user?.id) return;

    let cancelled = false;
    fetch(`/api/users/${session.user.id}/reputation`)
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load your profile");
        return res.json();
      })
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Something went wrong");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.id, router]);

  if (loading || status === "loading") {
    return (
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-12">
        <div className="h-40 animate-pulse rounded-3xl bg-stone-200/60" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-3xl bg-stone-200/50" />
          <div className="h-28 animate-pulse rounded-3xl bg-stone-200/50" />
          <div className="h-28 animate-pulse rounded-3xl bg-stone-200/50" />
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") return null;

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="rounded-3xl border border-stone-200 bg-white p-8">
          <p className="text-sm font-bold text-stone-900">
            {error || "Your profile could not be loaded."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
            >
              Retry
            </button>
            <Link
              href="/trips"
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700"
            >
              Browse trips
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { user, reputation, visibleRatings, ratingCount, trips, canSeeAudit, unresolvedAudit } = data;
  const isVerified = user.kycStatus === "verified";
  const avgReliability = average(visibleRatings.map((r) => r.reliability));
  const avgCommunication = average(visibleRatings.map((r) => r.communication));
  const avgPunctuality = average(visibleRatings.map((r) => r.punctuality));
  const disputesLost =
    reputation.disputesLostAsPayer + reputation.disputesLostAsDisputer;

  return (
    <div className="min-h-[85vh] bg-transparent py-8 sm:py-12 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <UserAvatar
                name={user.fullName}
                isVerified={isVerified}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
                    {user.fullName}
                  </h1>
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <ShieldCheck size={13} />
                      ID Reviewed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Clock size={13} />
                      {user.kycStatus}
                    </span>
                  )}
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                    {TIER_LABELS[user.subscriptionTier] ?? user.subscriptionTier}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-500">
                  Member since {formatDate(user.createdAt)}
                  {user.kycVerifiedAt
                    ? ` · ID reviewed ${formatDate(user.kycVerifiedAt)}`
                    : ""}
                </p>
                <p className="mt-3 max-w-xl text-sm text-stone-600">
                  {isVerified
                    ? "Verified traveler on Sathi. Ratings are shared only after completed trips, so your references reflect real time together."
                    : "Complete your ID verification to join trips, post plans, and build a verified travel record."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/trips/new"
                className="btn-shine inline-flex items-center gap-1.5 rounded-xl bg-[#2b6f9e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1f5880]"
              >
                <Compass size={14} />
                Post a trip
              </Link>
              <Link
                href="/trips"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-50"
              >
                Browse trips
              </Link>
              {!isVerified && (
                <Link
                  href="/verify"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                >
                  <ShieldCheck size={14} />
                  {user.kycStatus === "pending" ? "KYC pending" : "Verify ID"}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard label="Trips completed" value={reputation.tripsCompleted} />
          <StatCard label="Trips hosted" value={reputation.tripsHosted} />
          <StatCard
            label="Average rating"
            value={reputation.avgRating > 0 ? reputation.avgRating.toFixed(1) : "—"}
            icon={<Star size={14} className="text-amber-500" />}
          />
          <StatCard label="Reviews received" value={ratingCount} />
          <StatCard label="Disputes lost" value={disputesLost} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Reputation breakdown */}
          <section className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-emerald-700" />
              <h2 className="text-base font-bold text-stone-900">Reputation breakdown</h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Averages from revealed peer ratings. Ratings stay blind until every
              member submits or the 7-day window closes.
            </p>

            <div className="mt-5 space-y-4">
              <BreakdownBar
                label="Overall"
                value={reputation.avgRating}
                subtitle={`${ratingCount} review${ratingCount === 1 ? "" : "s"}`}
              />
              <BreakdownBar
                label="Reliability"
                value={avgReliability ?? 0}
                placeholder={!avgReliability}
              />
              <BreakdownBar
                label="Communication"
                value={avgCommunication ?? 0}
                placeholder={!avgCommunication}
              />
              <BreakdownBar
                label="Punctuality"
                value={avgPunctuality ?? 0}
                placeholder={!avgPunctuality}
              />
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-xs leading-relaxed text-emerald-900">
              <span className="font-bold">How this works: </span>
              ratings can only be submitted by travelers who completed a trip together.
              Disputes are counted separately, and unresolved payments are visible only
              to you, admins, and hosts reviewing a pending request.
            </div>
          </section>

          {/* Travel history */}
          <section className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin size={18} className="text-emerald-700" />
                <h2 className="text-base font-bold text-stone-900">Travel history</h2>
              </div>
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-600">
                {trips.length} trip{trips.length === 1 ? "" : "s"}
              </span>
            </div>

            {trips.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-stone-200 px-5 py-10 text-center">
                <p className="text-sm font-semibold text-stone-800">No trips yet</p>
                <p className="mt-1 text-xs text-stone-500">
                  Post a trip or request to join one to start your travel history.
                </p>
                <Link
                  href="/trips"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Browse trips
                  <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-stone-100">
                {trips.map((trip) => (
                  <div key={trip.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link
                        href={`/trips/${trip.id}`}
                        className="text-sm font-bold text-stone-900 hover:text-emerald-800"
                      >
                        {trip.title}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} />
                          {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                        </span>
                        <span className="text-stone-300">·</span>
                        <span>{trip.hostName}</span>
                        <span className="text-stone-300">·</span>
                        <span>
                          {trip.isHost ? "Host" : trip.role === "moderator" ? "Moderator" : "Member"}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                          STATUS_STYLES[trip.status] ?? STATUS_STYLES.draft
                        }`}
                      >
                        {trip.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Ratings received */}
        <section className="rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Star size={18} className="text-amber-500" />
              <h2 className="text-base font-bold text-stone-900">Ratings received</h2>
            </div>
            <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-600">
              {visibleRatings.length} revealed
            </span>
          </div>

          {visibleRatings.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-stone-200 px-5 py-10 text-center">
              <p className="text-sm font-semibold text-stone-800">No public ratings yet</p>
              <p className="mt-1 text-xs text-stone-500">
                Ratings reveal once all trip members submit or the 7-day window closes.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-stone-100">
              {visibleRatings.map((rating) => (
                <div key={rating.id} className="py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-stone-900">{rating.raterName}</p>
                      <p className="text-xs text-stone-500">{rating.tripTitle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StarRating rating={rating.overall} size={14} />
                      <span className="text-[11px] font-bold text-stone-500">
                        {formatDate(rating.submittedAt)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-500">
                    Reliability {rating.reliability}/5 · Communication {rating.communication}
                    /5 · Punctuality {rating.punctuality}/5
                  </p>
                  {rating.note && (
                    <p className="mt-1.5 text-xs italic text-stone-700">&ldquo;{rating.note}&rdquo;</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Audit view (self/admin/host with pending request) */}
        {canSeeAudit && (
          <section className="rounded-3xl border border-amber-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-600" />
              <h2 className="text-base font-bold text-stone-900">Unresolved payment audit</h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Expired or unresolved notices where you are the payer. This view is
              intentionally limited.
            </p>

            {unresolvedAudit.length === 0 ? (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                <CheckCircle2 size={16} />
                Clean record — no unresolved expired payment notices.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {unresolvedAudit.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900">
                        {item.tripTitle} · {formatCurrency(item.amount)} · {item.noticeType}
                      </p>
                      <span className="rounded-full bg-stone-200 px-2.5 py-1 text-[10px] font-bold uppercase text-stone-800">
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1">
                      {item.events.map((event) => (
                        <p key={event.id} className="text-xs text-stone-600">
                          <span className="font-bold text-stone-800">
                            {event.eventType.replace(/_/g, " ")}
                          </span>{" "}
                          by {event.actorName} · {formatDate(event.createdAt)}
                          {event.note && ` — "${event.note}"`}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="flex items-center justify-between gap-3 pb-4 text-xs text-stone-500">
          <span className="flex items-center gap-1.5">
            <BadgeCheck size={14} className="text-emerald-700" />
            Sathi reputation is built from completed trips and transparent ledger history.
          </span>
          <Link href="/my-trips" className="font-bold text-emerald-800 hover:underline">
            Manage my trips →
          </Link>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon?: ReactNode;
}) {
  return (
    <div className="tilt-card card-paper rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-center justify-between text-stone-400">
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-stone-900">{value}</p>
    </div>
  );
}

function BreakdownBar({
  label,
  value,
  placeholder,
  subtitle,
}: {
  label: string;
  value: number;
  placeholder?: boolean;
  subtitle?: string;
}) {
  const percent = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-xs font-semibold text-stone-700">{label}</span>
        <span className="text-xs font-bold text-stone-900">
          {placeholder ? "—" : `${value.toFixed(1)} / 5`}
          {subtitle && <span className="ml-1 font-normal text-stone-400">{subtitle}</span>}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
        <div
          className="h-full rounded-full bg-emerald-700 transition-all"
          style={{ width: `${placeholder ? 0 : percent}%` }}
        />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ShieldCheck,
  MapPin,
  Calendar,
  Users,
  Lock,
  PlusCircle,
  SearchX,
  Sparkles,
  Star,
  ArrowRight,
} from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { formatCurrency, formatDate } from "@/lib/utils";

type TripSummary = {
  id: string;
  title: string;
  destination: string[] | string;
  startDate: string;
  endDate: string;
  maxMembers: number | null;
  genderPreference: "mixed" | "women_only" | "men_only";
  status: string;
  memberCount: number;
  spotsLeft: number;
  estimatedPerPerson: number;
  host: {
    id: string;
    fullName: string;
    kycStatus: string;
    avgRating: number;
    tripsCompleted: number;
  };
};

const GENDER_LABELS: Record<string, string> = {
  mixed: "Mixed group",
  women_only: "Women-only",
  men_only: "Men-only",
};

const STATUS_STYLES: Record<string, string> = {
  published: "bg-blue-50 text-blue-800 border-blue-200",
  forming: "bg-amber-50 text-amber-900 border-amber-200",
};

function destinationLabel(destination: string[] | string) {
  return Array.isArray(destination) ? destination.join(" → ") : String(destination);
}

export default function TripsDiscoveryPage() {
  const { data: session, status } = useSession();
  const isVerified = session?.user?.kycStatus === "verified";

  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [destinationInput, setDestinationInput] = useState("");
  const [destination, setDestination] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [minRating, setMinRating] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Debounce the free-text search so typing does not fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDestination(destinationInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [destinationInput]);

  useEffect(() => {
    const controller = new AbortController;
    const params = new URLSearchParams();
    if (destination) params.set("destination", destination);
    if (genderFilter) params.set("gender", genderFilter);
    if (minBudget) params.set("minBudget", minBudget);
    if (maxBudget) params.set("maxBudget", maxBudget);
    if (minRating) params.set("minHostRating", minRating);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    fetch(`/api/trips?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load trips"))))
      .then((data) => setTrips(data.trips ?? []))
      .catch((err) => {
        if (err.name !== "AbortError") setError("Could not load trips. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [destination, genderFilter, minBudget, maxBudget, minRating, startDate, endDate, status]);

  const hasFilters =
    Boolean(destination || genderFilter || minBudget || maxBudget || minRating || startDate || endDate);

  const clearFilters = () => {
    setDestinationInput("");
    setDestination("");
    setGenderFilter("");
    setMinBudget("");
    setMaxBudget("");
    setMinRating("");
    setStartDate("");
    setEndDate("");
  };

  const ctaHref = !session
    ? "/login"
    : isVerified
      ? "/trips/new"
      : "/verify";

  const ctaLabel = !session
    ? "Sign in to post"
    : isVerified
      ? "Post a trip"
      : "Verify to post";

  return (
    <div className="min-h-[85vh] bg-[#fafaf9] py-8 sm:py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {!isVerified && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-950">
              <Lock size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <span>
                You&apos;re browsing in <strong>preview mode</strong>. Complete ID
                verification to post trips or request to join.
              </span>
            </div>
            <Link
              href={session ? "/verify" : "/login"}
              className="shrink-0 rounded-xl bg-amber-700 px-4 py-2 text-center text-xs font-bold text-white transition hover:bg-amber-800"
            >
              {session ? "Verify ID now" : "Sign in to verify"}
            </Link>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-2">
              <Sparkles size={13} />
              Trip board
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900">
              Find your people. Split the cost.
            </h1>
            <p className="text-sm text-stone-600 mt-1 max-w-2xl">
              Browse published trips with ID-reviewed hosts, compare transparent per-person
              estimates, and request to join the one that fits.
            </p>
          </div>

          {isVerified ? (
            <Link
              href="/trips/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 shadow-sm"
            >
              <PlusCircle size={16} />
              Post a trip
            </Link>
          ) : (
            <Link
              href={ctaHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-stone-800 shadow-sm"
            >
              <Lock size={15} />
              {ctaLabel}
            </Link>
          )}
        </div>

        {/* Filters */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="rounded-3xl border border-stone-200 bg-white p-4 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Destination
              </span>
              <div className="relative">
                <MapPin size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={destinationInput}
                  onChange={(e) => setDestinationInput(e.target.value)}
                  placeholder="Sajek, Cox's Bazar, Srimangal..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-9 pr-3 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Group
              </span>
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              >
                <option value="">Any group</option>
                <option value="mixed">Mixed</option>
                <option value="women_only">Women-only</option>
                <option value="men_only">Men-only</option>
              </select>
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Host rating
              </span>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              >
                <option value="">Any rating</option>
                <option value="4">4.0+</option>
                <option value="4.5">4.5+</option>
                <option value="4.8">4.8+</option>
              </select>
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Budget / person (min)
              </span>
              <input
                type="number"
                min="0"
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
                placeholder="৳0"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              />
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Budget / person (max)
              </span>
              <input
                type="number"
                min="0"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                placeholder="৳9,000"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              />
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Start date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              />
            </label>

            <label>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Return by
              </span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
            <p className="text-xs text-stone-500">
              {hasFilters ? "Refining your search" : "Showing all published trips"} ·{" "}
              {!loading && `${trips.length} trip${trips.length === 1 ? "" : "s"}`}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-stone-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear filters
            </button>
          </div>
        </form>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl border border-stone-200 bg-white/70" />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stone-300 bg-white/60 px-6 py-16 text-center">
            <SearchX size={28} className="mx-auto text-stone-400" />
            <h2 className="mt-4 text-base font-bold text-stone-900">No trips match that search</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">
              Try widening the dates or budget, or clear filters to see every open trip.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {trips.map((trip) => {
                const rating = trip.host.avgRating;
                return (
                  <article
                    key={trip.id}
                    className="group flex flex-col rounded-3xl border border-stone-200 bg-white p-5 shadow-xs transition hover:border-stone-300 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                          STATUS_STYLES[trip.status] ?? STATUS_STYLES.published
                        }`}
                      >
                        {trip.status.replace("_", " ")}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-bold text-stone-700">
                        {GENDER_LABELS[trip.genderPreference] ?? trip.genderPreference}
                      </span>
                    </div>

                    <h2 className="mt-3 text-base font-bold leading-snug text-stone-900">
                      {trip.title}
                    </h2>

                    <div className="mt-2 space-y-1 text-xs text-stone-600">
                      <p className="flex items-center gap-1.5">
                        <MapPin size={14} className="text-emerald-700" />
                        {destinationLabel(trip.destination)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar size={14} className="text-stone-400" />
                        {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Users size={14} className="text-stone-400" />
                        {trip.memberCount} / {trip.maxMembers ?? "—"} members
                        <span className="text-stone-300">·</span>
                        {trip.spotsLeft} spot{trip.spotsLeft === 1 ? "" : "s"} left
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
                      <div className="flex min-w-0 items-center gap-2">
                        <UserAvatar
                          name={trip.host.fullName}
                          isVerified={trip.host.kycStatus === "verified"}
                          size="sm"
                          showBadge={false}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-stone-900">
                              {trip.host.fullName}
                            </span>
                            {trip.host.kycStatus === "verified" && (
                              <ShieldCheck
                                size={13}
                                className="shrink-0 text-emerald-700"
                                aria-label="Identity document reviewed"
                              />
                            )}
                          </div>
                          <p className="flex items-center gap-1 text-[11px] text-stone-500">
                            {rating > 0 && (
                              <>
                                <Star size={12} className="fill-amber-400 text-amber-400" />
                                {rating.toFixed(1)}
                                <span className="text-stone-400">·</span>
                              </>
                            )}
                            {trip.host.tripsCompleted} trips
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-black text-stone-900">
                          {formatCurrency(trip.estimatedPerPerson)}
                        </span>
                        <span className="block text-[10px] text-stone-500">/person</span>
                      </div>
                    </div>

                    <Link
                      href={`/trips/${trip.id}`}
                      className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        isVerified
                          ? "bg-emerald-700 text-white hover:bg-emerald-800"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      {isVerified ? "View trip & request to join" : "Verify to view"}
                      <ArrowRight size={14} />
                    </Link>
                  </article>
                );
              })}
            </div>
            <div className="pt-2 text-center text-xs text-stone-500">
              Need to post your own trip?{" "}
              <Link
                href={ctaHref}
                className="font-bold text-emerald-800 hover:underline"
              >
                {ctaLabel}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

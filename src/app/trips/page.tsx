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
  SearchX,
  Sparkles,
  Star,
  ArrowRight,
  BadgeCheck,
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
  published: "bg-white/90 text-sky-900 border-sky-200/80",
  forming: "bg-amber-100/95 text-amber-950 border-amber-200/80",
};

const TRIP_IMAGES: Record<string, string> = {
  sajek:
    "https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=1200&q=80",
  "cox's bazar":
    "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=1200&q=80",
  srimangal:
    "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80",
  bandarban:
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
  kuakata:
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
  "saint martin":
    "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80",
};

function tripImage(trip: TripSummary): string {
  const text = (
    Array.isArray(trip.destination) ? trip.destination.join(" ") : trip.destination
  ).toLowerCase();
  for (const [key, value] of Object.entries(TRIP_IMAGES)) {
    if (text.includes(key)) return value;
  }
  return "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80";
}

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
    <div className="min-h-[85vh] bg-transparent py-8 sm:py-12 px-4 sm:px-6">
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

        <section className="relative overflow-hidden rounded-[32px] bg-[#101820] px-5 py-8 text-white sm:px-10 sm:py-12">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#cfe0ea]/20 blur-3xl float-orb" />
          <div className="absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-[#2f7f9f]/30 blur-3xl float-orb-alt" />
          <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
                <Sparkles size={13} />
                Trip board
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                Find your people. Split the cost.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
                Browse published trips with ID-reviewed hosts, compare transparent
                per-person estimates, and request to join the one that fits.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={ctaHref}
                  className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-[#cfe0ea] px-5 py-2.5 text-xs font-black text-[#173d68] transition hover:bg-[#b9d9e8]"
                >
                  {ctaLabel}
                  <ArrowRight size={14} />
                </Link>
                <Link
                  href="/trips"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  Browse all trips
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "ID-reviewed", label: "Hosts before booking" },
                { value: "Line items", label: "Every Taka accounted for" },
                { value: "Host-approved", label: "Joins before the roster locks" },
                { value: "Clear math", label: "Odd Takas are shown" },
              ].map((stat) => (
                <div key={stat.label} className="tilt-card rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-sm font-black text-white">{stat.value}</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-white/50">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Filters */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="card-paper rounded-[24px] border border-[#101820]/10 bg-white/95 p-4 shadow-[0_18px_50px_-35px_rgba(12,24,18,0.45)] backdrop-blur"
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
                  <article key={trip.id} className="tilt-card card-paper group flex flex-col overflow-hidden rounded-[24px] border border-[#101820]/10 bg-white shadow-[0_18px_50px_-35px_rgba(12,24,18,0.45)]">
                    <div className="relative h-36 overflow-hidden sm:h-40">
                      <img
                        src={tripImage(trip)}
                        alt={trip.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide backdrop-blur ${
                            STATUS_STYLES[trip.status] ?? STATUS_STYLES.published
                          }`}
                        >
                          {trip.status.replace("_", " ")}
                        </span>
                        <span className="rounded-full border border-white/70 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink backdrop-blur">
                          {GENDER_LABELS[trip.genderPreference] ?? trip.genderPreference}
                        </span>
                      </div>
                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-base font-black leading-tight">
                            {trip.title}
                          </h2>
                          {trip.host.kycStatus === "verified" && (
                            <BadgeCheck
                              size={17}
                              className="mt-0.5 shrink-0 text-[#cfe0ea]"
                              aria-label="Identity document reviewed"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="space-y-1 text-xs text-ink-soft">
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

                      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-cream/70 p-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <UserAvatar
                            name={trip.host.fullName}
                            isVerified={trip.host.kycStatus === "verified"}
                            size="sm"
                            showBadge={false}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-ink">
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
                            <p className="flex items-center gap-1 text-[11px] text-ink-soft">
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
                          <span className="text-sm font-black text-ink">
                            {formatCurrency(trip.estimatedPerPerson)}
                          </span>
                          <span className="block text-[10px] text-ink-soft">/person</span>
                        </div>
                      </div>

                      <Link
                        href={`/trips/${trip.id}`}
                        onMouseEnter={() => {
                          void fetch(`/api/trips/${trip.id}`).catch(() => {});
                        }}
                        onFocus={() => {
                          void fetch(`/api/trips/${trip.id}`).catch(() => {});
                        }}
                        className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          isVerified
                            ? "bg-[#101820] text-white hover:bg-[#1f2937]"
                            : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                        }`}
                      >
                        {isVerified ? "View trip & request to join" : "Verify to view"}
                        <ArrowRight size={14} />
                      </Link>
                    </div>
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

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ShieldCheck, MapPin, Calendar, Users, Lock, PlusCircle } from "lucide-react";

interface TripSummary {
  id: string;
  title: string;
  destination: string[] | string;
  startDate: string;
  endDate: string;
  maxMembers: number | null;
  genderPreference: "mixed" | "women_only" | "men_only";
  status: string;
  memberCount: number;
  estimatedPerPerson: number;
  previewOnly: boolean;
  host: {
    id: string;
    fullName: string;
    kycStatus: string;
    avgRating: number;
    tripsCompleted: number;
  };
}

export default function TripsDiscoveryPage() {
  const { data: session } = useSession();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [destinationFilter, setDestinationFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [gateNotice, setGateNotice] = useState("");

  const isVerified = session?.user?.kycStatus === "verified";

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (destinationFilter.trim()) params.set("destination", destinationFilter.trim());
    if (genderFilter) params.set("gender", genderFilter);

    fetch(`/api/trips?${params.toString()}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        setTrips(data.trips || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    return () => controller.abort();
  }, [destinationFilter, genderFilter]);

  const handleActionClick = (actionLabel: string) => {
    if (!session) {
      setGateNotice(`Please sign in and verify your ID to ${actionLabel}.`);
      return;
    }
    if (!isVerified) {
      setGateNotice(
        `You're in browse-only mode. Complete KYC verification to ${actionLabel}.`
      );
      return;
    }
    setGateNotice("Trip workspace & join requests will open in Phase 2.");
  };

  return (
    <div className="min-h-[85vh] bg-[#fafaf9] py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {!isVerified && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-amber-900">
              <Lock size={18} className="text-amber-600 shrink-0" />
              <span>
                You&apos;re browsing in <strong>preview mode</strong>. Complete ID
                verification to post trips or request to join.
              </span>
            </div>
            <Link
              href={session ? "/verify" : "/login"}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold text-center transition shrink-0"
            >
              {session ? "Verify ID Now" : "Sign In to Verify"}
            </Link>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-stone-900 tracking-tight">
              Discover Verified Group Trips
            </h1>
            <p className="text-sm text-stone-600">
              Transparent cost-sharing across Bangladesh with ID-reviewed travelers.
            </p>
          </div>

          {isVerified ? (
            <Link
              href="/trips/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#155e39] hover:bg-[#114b2d] text-white text-sm font-bold transition"
            >
              <PlusCircle size={16} /> Post a Trip
            </Link>
          ) : (
            <button
              onClick={() => handleActionClick("post a trip")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-200 text-stone-700 text-sm font-bold hover:bg-stone-300 transition"
            >
              <Lock size={15} /> Post a Trip (KYC Required)
            </button>
          )}
        </div>

        {gateNotice && (
          <div className="mb-6 bg-stone-900 text-white px-4 py-3 rounded-xl text-sm flex items-center justify-between">
            <span>{gateNotice}</span>
            <Link href="/verify" className="underline font-bold ml-4 shrink-0">
              Go to KYC →
            </Link>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Search destination (e.g. Sajek, Cox's Bazar)..."
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            className="flex-1 px-4 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#155e39]"
          />
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-4 py-2 rounded-xl border border-stone-200 text-sm bg-white"
          >
            <option value="">All Groups</option>
            <option value="mixed">Mixed</option>
            <option value="women_only">Women-Only</option>
            <option value="men_only">Men-Only</option>
          </select>
        </div>

        {loading ? (
          <p className="text-sm text-stone-500">Loading trips...</p>
        ) : trips.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-sm text-stone-500">
            No matching trips found.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {trips.map((trip) => {
              const destLabel = Array.isArray(trip.destination)
                ? trip.destination.join(" → ")
                : String(trip.destination);
              return (
                <div
                  key={trip.id}
                  className="bg-white rounded-3xl border border-stone-200 p-5 flex flex-col justify-between shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold uppercase">
                        {trip.status}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-[11px] font-semibold">
                        {trip.genderPreference.replace("_", "-")}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-stone-900 leading-snug">
                      {trip.title}
                    </h2>

                    <p className="text-xs text-stone-600 flex items-center gap-1.5 mt-2">
                      <MapPin size={14} className="text-[#155e39]" /> {destLabel}
                    </p>
                    <p className="text-xs text-stone-600 flex items-center gap-1.5 mt-1">
                      <Calendar size={14} className="text-stone-400" />
                      {new Date(trip.startDate).toLocaleDateString()} –{" "}
                      {new Date(trip.endDate).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-stone-600 flex items-center gap-1.5 mt-1">
                      <Users size={14} className="text-stone-400" />
                      {trip.memberCount}
                      {trip.maxMembers ? ` / ${trip.maxMembers}` : ""} members
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-stone-100">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                        <span>{trip.host.fullName}</span>
                        {trip.host.kycStatus === "verified" && (
                          <span
                            title="Identity document manually reviewed"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold"
                          >
                            <ShieldCheck size={12} /> ID Reviewed
                          </span>
                        )}
                      </div>
                      <span className="text-sm font-black text-stone-900">
                        ৳{trip.estimatedPerPerson.toLocaleString()}
                        <span className="text-[11px] font-normal text-stone-500">/person</span>
                      </span>
                    </div>

                    {isVerified ? (
                      <Link
                        href={`/trips/${trip.id}`}
                        className="block text-center w-full py-2.5 rounded-xl text-xs font-bold transition bg-[#155e39] hover:bg-[#114b2d] text-white"
                      >
                        View &amp; Request to Join
                      </Link>
                    ) : (
                      <button
                        onClick={() => handleActionClick("request to join this trip")}
                        className="w-full py-2.5 rounded-xl text-xs font-bold transition bg-stone-100 hover:bg-stone-200 text-stone-700"
                      >
                        Verify ID to Join
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

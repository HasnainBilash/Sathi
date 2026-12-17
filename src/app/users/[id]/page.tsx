"use client";

import { useEffect, useState } from "react";
import { useRouteId } from "@/lib/useRouteId";
import Link from "next/link";
import { ShieldCheck, Star, AlertTriangle, Calendar, MapPin } from "lucide-react";
import ReportModal from "@/components/ReportModal";

interface ReputationPayload {
  user: {
    id: string;
    fullName: string;
    kycStatus: string;
    kycVerifiedAt: string | null;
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
  visibleRatings: Array<{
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
  }>;
  canSeeAudit: boolean;
  unresolvedAudit: Array<{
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
  }>;
}

export default function UserProfilePage() {
  const userId = useRouteId(/\/users\/([^/]+)$/);
  const [data, setData] = useState<ReputationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/users/${userId}/reputation`)
      .then(async (res) => ({ ok: res.ok, body: await res.json() }))
      .then(({ ok, body }) => {
        if (!ok) setError(body.error || "User not found");
        else setData(body);
        setLoading(false);
      })
      .catch(() => {
        setError("Network error while loading profile");
        setLoading(false);
      });
  }, [userId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading traveler profile...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent px-4">
        <div className="max-w-md bg-white rounded-3xl border border-stone-200 p-8 text-center">
          <p className="font-bold text-stone-900">{error || "Profile not found"}</p>
          <Link href="/trips" className="text-xs font-bold text-[#1d4f86] underline mt-3 inline-block">
            Back to Discover
          </Link>
        </div>
      </div>
    );
  }

  const { user, reputation, visibleRatings, canSeeAudit, unresolvedAudit } = data;

  return (
    <div className="min-h-screen bg-transparent py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-stone-900">{user.fullName}</h1>
              {user.kycStatus === "verified" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                  <ShieldCheck size={13} /> ID Reviewed
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-1 flex items-center gap-1">
              <Calendar size={12} /> Joined{" "}
              {new Date(user.createdAt).toLocaleDateString("en-GB", {
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
          <ReportModal targetType="user" targetId={user.id} targetLabel={user.fullName} />
        </div>

        {/* Reputation Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Trips Completed", value: reputation.tripsCompleted },
            { label: "Trips Hosted", value: reputation.tripsHosted },
            { label: "Avg Rating", value: reputation.avgRating.toFixed(1) },
            { label: "Host Cancels", value: reputation.tripsCancelledAsHost },
            { label: "Disputes Lost (Payer)", value: reputation.disputesLostAsPayer },
            { label: "Disputes Lost (Disputer)", value: reputation.disputesLostAsDisputer },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white rounded-2xl border border-stone-200 p-4 text-center"
            >
              <p className="text-xl font-extrabold text-stone-900">{stat.value}</p>
              <p className="text-[11px] font-semibold text-stone-500 mt-1">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Visible Ratings */}
        <section className="bg-white rounded-3xl border border-stone-200 p-6">
          <h2 className="text-lg font-bold text-stone-900 mb-4 flex items-center gap-2">
            <Star size={17} className="text-amber-500" /> Peer Ratings ({visibleRatings.length})
          </h2>
          {visibleRatings.length === 0 ? (
            <p className="text-sm text-stone-500">
              No public ratings yet. Ratings reveal once all trip members submit or the 7-day window closes.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {visibleRatings.map((r) => (
                <div key={r.id} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-stone-900">
                      {r.raterName} ·{" "}
                      <span className="font-normal text-stone-500">{r.tripTitle}</span>
                    </p>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      {r.overall} ★
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-1">
                    Reliability {r.reliability}/5 · Communication {r.communication}/5 · Punctuality{" "}
                    {r.punctuality}/5
                  </p>
                  {r.note && (
                    <p className="text-xs text-stone-700 mt-1.5 italic">
                      &ldquo;{r.note}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Unresolved Audit View (Host / Self / Admin only) */}
        {canSeeAudit && (
          <section className="bg-white rounded-3xl border border-stone-200 p-6">
            <h2 className="text-lg font-bold text-stone-900 mb-1 flex items-center gap-2">
              <AlertTriangle size={17} className="text-amber-600" /> Unresolved Payment Audit View
            </h2>
            <p className="text-xs text-stone-500 mb-4">
              Visible only to you, admins, and hosts reviewing a pending join request.
            </p>
            {unresolvedAudit.length === 0 ? (
              <p className="text-sm text-emerald-700 font-medium">
                Clean record — no unresolved expired payment notices.
              </p>
            ) : (
              <div className="space-y-3">
                {unresolvedAudit.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                        <MapPin size={13} className="text-stone-500" />
                        {item.tripTitle} — ৳{item.amount.toLocaleString()} ({item.noticeType})
                      </p>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-800">
                        unresolved_recorded
                      </span>
                    </div>
                    <div className="space-y-1">
                      {item.events.map((ev) => (
                        <p key={ev.id} className="text-xs text-stone-600">
                          <span className="font-bold text-stone-800">
                            {ev.eventType.replace(/_/g, " ")}
                          </span>{" "}
                          by {ev.actorName} · {new Date(ev.createdAt).toLocaleString("en-GB")}
                          {ev.note && ` — "${ev.note}"`}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

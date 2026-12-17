"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  ShieldCheck,
  MapPin,
  Calendar,
  Users,
  Lock,
  Check,
  X,
  FileText,
  UserMinus,
  Crown,
  Link2,
} from "lucide-react";
import { useRouteId } from "@/lib/useRouteId";
import PlanAndCostsTab, {
  type WorkspaceAddRequest,
  type WorkspaceLineItem,
} from "@/components/PlanAndCostsTab";
import LedgerAndSettlementTab from "@/components/LedgerAndSettlementTab";
import RatingsTab from "@/components/RatingsTab";
import ReportModal from "@/components/ReportModal";

interface TripDetail {
  id: string;
  title: string;
  destination: string[] | string;
  startDate: string;
  endDate: string;
  maxMembers: number | null;
  genderPreference: string;
  status: string;
  joinDeadline: string;
  cancellationReason: string | null;
  memberCount: number;
  isMember: boolean;
  isHost: boolean;
  viewerRole: string | null;
  previewOnly: boolean;
  host: {
    id: string;
    fullName: string;
    kycStatus: string;
    reputation: {
      tripsCompleted: number;
      tripsHosted: number;
      avgRating: string;
      disputesLostAsPayer: number;
      disputesLostAsDisputer: number;
    } | null;
  };
  members: Array<{
    userId: string;
    role: string;
    joinedAt: string;
    user: { id: string; fullName: string; kycStatus: string; gender: string };
  }>;
  lineItems: WorkspaceLineItem[];
  addRequests: WorkspaceAddRequest[];
  joinRequests: Array<{
    id: string;
    introMessage: string | null;
    createdAt: string;
    user: {
      id: string;
      fullName: string;
      kycStatus: string;
      gender: string;
      reputation: {
        tripsCompleted: number;
        avgRating: string;
        disputesLostAsPayer: number;
        disputesLostAsDisputer: number;
      } | null;
    };
  }>;
  myJoinRequest: {
    id: string;
    status: string;
    introMessage: string | null;
  } | null;
}

export default function TripDetailPage() {
  const tripId = useRouteId(/\/trips\/([^/]+)(?:\/manifest)?$/);
  const router = useRouter();
  const { data: session } = useSession();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loadedTripId, setLoadedTripId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const [actionMsg, setActionMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [introMessage, setIntroMessage] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [activeTab, setActiveTab] = useState<"plan" | "ledger" | "ratings">("plan");

  const loadTrip = useCallback(async () => {
    if (!tripId) return;
    const res = await fetch(`/api/trips/${tripId}?t=${Date.now()}&fresh=1`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load trip");
      return;
    }
    setTrip(data.trip);
    setError("");
    setLoadedTripId(tripId);
  }, [tripId]);

  useEffect(() => {
    if (!tripId) return;
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    fetch(`/api/trips/${tripId}?t=${Date.now()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;
        if (!ok) setError(data.error || "Unable to load trip");
        else {
          setTrip(data.trip);
          setError("");
        }
        setLoadedTripId(tripId);
      })
      .catch(() => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;
        setError("Could not load this trip. Check your connection and try again.");
        setLoadedTripId(tripId);
      });
    return () => controller.abort();
  }, [tripId]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionMsg("Copy the link from your browser address bar.");
    }
  };

  const handleJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg("");
    const res = await fetch(`/api/trips/${tripId}/join-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ introMessage }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || "Could not send request");
      return;
    }
    setActionMsg("Join request sent to the host!");
    await loadTrip();
  };

  const handleRespondRequest = async (
    reqId: string,
    decision: "accept" | "reject"
  ) => {
    setActionMsg("");
    const res = await fetch(`/api/trips/${tripId}/join-requests/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || "Action failed");
      return;
    }
    setActionMsg(`Request ${decision}ed.`);
    await loadTrip();
  };

  const handleTransition = async (
    action: "publish" | "lock" | "start" | "complete" | "cancel",
    forceDefaultShare = false
  ) => {
    setActionMsg("");
    const res = await fetch(`/api/trips/${tripId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        cancellationReason: cancelReason,
        forceDefaultShare,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.code === "UNVOTED_ITEMS_DEADLOCK") {
        setActionMsg(
          `${data.error} (${data.unvotedCount} unvoted). You can default remaining votes to 'share' or wait for members.`
        );
      } else {
        setActionMsg(data.error || "Transition failed");
      }
      return;
    }
    setShowCancelBox(false);
    setActionMsg(`Trip moved to ${data.trip.status.toUpperCase()}.`);
    await loadTrip();
  };

  const handleMemberAction = async (
    userId: string,
    action: "promote_moderator" | "demote_member" | "kick" | "depart_mid_trip"
  ) => {
    setActionMsg("");
    const res = await fetch(`/api/trips/${tripId}/members/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || "Failed to update member");
      return;
    }
    setActionMsg("Member updated.");
    await loadTrip();
  };

  const handleLeave = async () => {
    setActionMsg("");
    const res = await fetch(`/api/trips/${tripId}/leave`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || "Unable to leave trip");
      return;
    }
    router.push("/trips");
  };

  const isBootstrapping = !tripId || loadedTripId !== tripId;
  if (isBootstrapping) {
    return (
      <div className="min-h-[85vh] bg-[#eef2f6] px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <div className="h-9 w-40 animate-pulse rounded-full bg-[#dfe3d8]" />
          <div className="mt-5 overflow-hidden rounded-[28px] border border-[#1e293b]/10 bg-white shadow-[0_24px_70px_-45px_rgba(12,24,18,0.45)]">
            <div className="h-56 animate-pulse bg-[#e2e8f0] sm:h-72" />
            <div className="space-y-4 p-6 sm:p-8">
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-24 animate-pulse rounded-full bg-[#dfe3d8]" />
                <div className="h-6 w-28 animate-pulse rounded-full bg-[#e8e6dc]" />
              </div>
              <div className="h-9 w-3/4 animate-pulse rounded-2xl bg-[#cbd5e1]" />
              <div className="h-4 w-1/2 animate-pulse rounded-xl bg-[#e2e8f0]" />
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="h-20 animate-pulse rounded-2xl bg-[#e9e7dc]" />
                <div className="h-20 animate-pulse rounded-2xl bg-[#e9e7dc]" />
                <div className="h-20 animate-pulse rounded-2xl bg-[#e9e7dc]" />
              </div>
            </div>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
            <div className="h-64 animate-pulse rounded-[28px] bg-[#e2e8f0]" />
            <div className="h-64 animate-pulse rounded-[28px] bg-[#dbe3ea]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-[#eef2f6] px-4 py-10">
        <div className="w-full max-w-md rounded-[28px] border border-[#1e293b]/10 bg-white p-8 text-center shadow-[0_24px_70px_-45px_rgba(12,24,18,0.45)]">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-700">
            <Lock size={22} />
          </div>
          <h1 className="mt-4 text-xl font-black tracking-tight text-[#101820]">
            {error && error.includes("Could not load") ? "Couldn&apos;t load this trip" : "Trip not found"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#53616e]">
            {error || "The trip may have been cancelled, archived, or the link may be incorrect."}
          </p>
          <Link
            href="/trips"
            className="btn-shine mt-6 inline-flex items-center justify-center rounded-xl bg-[#101820] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1f2937]"
          >
            ← Back to discovery
          </Link>
        </div>
      </div>
    );
  }

  const destLabel = Array.isArray(trip.destination)
    ? trip.destination.join(" → ")
    : String(trip.destination);
  const totalEstimated = trip.lineItems.reduce((s, i) => s + i.estimatedTotal, 0);

  return (
    <div className="min-h-[85vh] bg-transparent py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Card */}
        <div className="tilt-card card-paper bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase">
                {trip.status.replace("_", " ")}
              </span>
              <span className="px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold">
                {trip.genderPreference.replace("_", "-")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {trip.isMember &&
                ["locked", "in_progress", "completed", "settled", "archived"].includes(
                  trip.status
                ) && (
                  <Link
                    href={`/trips/${trip.id}/manifest`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 transition"
                  >
                    <FileText size={14} /> Trip Manifest
                  </Link>
                )}
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 transition hover:bg-stone-50"
              >
                {copied ? <Check size={14} /> : <Link2 size={14} />}
                {copied ? "Link copied" : "Copy link"}
              </button>
              <ReportModal
                targetType="trip"
                targetId={trip.id}
                targetLabel={trip.title}
                compact
              />
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
            {trip.title}
          </h1>

          <div className="flex flex-wrap gap-4 text-xs text-stone-600 mt-3">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} className="text-[#1d4f86]" /> {destLabel}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar size={14} className="text-stone-400" />
              {new Date(trip.startDate).toLocaleDateString()} –{" "}
              {new Date(trip.endDate).toLocaleDateString()}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-stone-400" />
              {trip.memberCount}
              {trip.maxMembers ? ` / ${trip.maxMembers}` : ""} members
            </span>
          </div>

          <div className="mt-5 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-stone-500">Host:</span>
              <span className="font-bold text-stone-900">{trip.host.fullName}</span>
              {trip.host.kycStatus === "verified" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  <ShieldCheck size={12} /> ID Reviewed
                </span>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-stone-500">Total Est. Plan: </span>
              <span className="text-base font-black text-stone-900">
                ৳{totalEstimated.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {actionMsg && (
          <div className="bg-stone-900 text-white px-4 py-3 rounded-xl text-sm flex flex-wrap items-center justify-between gap-2">
            <span>{actionMsg}</span>
            {actionMsg.includes("unvoted") && trip.isHost && (
              <button
                onClick={() => handleTransition("lock", true)}
                className="px-3 py-1 rounded-lg bg-amber-500 text-stone-950 text-xs font-bold"
              >
                Default Unvoted to Share &amp; Lock
              </button>
            )}
          </div>
        )}

        {/* Host Lifecycle Controls */}
        {trip.isHost && !["settled", "cancelled", "archived"].includes(trip.status) && (
          <div className="tilt-card card-paper bg-white rounded-3xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Host Controls
            </span>
            <div className="flex flex-wrap gap-2">
              {trip.status === "draft" && (
                <button
                  onClick={() => handleTransition("publish")}
                  className="px-4 py-2 rounded-xl bg-[#1d4f86] text-white text-xs font-bold"
                >
                  Publish Trip
                </button>
              )}
              {(trip.status === "published" || trip.status === "forming") && (
                <button
                  onClick={() => handleTransition("lock")}
                  className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
                >
                  Lock Roster
                </button>
              )}
              {trip.status === "locked" && (
                <button
                  onClick={() => handleTransition("start")}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
                >
                  Start Trip
                </button>
              )}
              {trip.status === "in_progress" && (
                <button
                  onClick={() => handleTransition("complete")}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold"
                >
                  Complete Trip
                </button>
              )}
              {["published", "forming", "locked"].includes(trip.status) && (
                <button
                  onClick={() => setShowCancelBox(!showCancelBox)}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50"
                >
                  Cancel Trip
                </button>
              )}
            </div>

            {showCancelBox && (
              <div className="w-full pt-3 border-t border-stone-100 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Cancellation reason (required if payments exist)"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs"
                />
                <button
                  onClick={() => handleTransition("cancel")}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                >
                  Confirm Cancel
                </button>
              </div>
            )}
          </div>
        )}

        {/* Join Request Box for Verified Non-Members */}
        {!trip.isMember && (
          <div className="tilt-card card-paper bg-white rounded-3xl border border-stone-200 p-6">
            {trip.previewOnly ? (
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-stone-700">
                  <Lock size={18} className="text-amber-600" />
                  <span>Complete KYC verification to view the full plan and request to join.</span>
                </div>
                <Link
                  href={session ? "/verify" : "/login"}
                  className="px-4 py-2 rounded-xl bg-[#1d4f86] text-white text-xs font-bold shrink-0"
                >
                  {session ? "Verify ID" : "Sign In"}
                </Link>
              </div>
            ) : trip.myJoinRequest ? (
              <div className="text-sm text-stone-700">
                Your join request status:{" "}
                <span className="font-bold uppercase text-[#1d4f86]">
                  {trip.myJoinRequest.status}
                </span>
              </div>
            ) : ["published", "forming"].includes(trip.status) ? (
              <form onSubmit={handleJoinRequest} className="space-y-3">
                <h2 className="text-sm font-bold text-stone-900">Request to Join This Trip</h2>
                <textarea
                  rows={2}
                  value={introMessage}
                  onChange={(e) => setIntroMessage(e.target.value)}
                  placeholder="Short intro for the host (travel style, pickup point, etc.)..."
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
                <button
                  type="submit"
                  className="btn-shine px-5 py-2.5 rounded-xl bg-[#1d4f86] hover:bg-[#173d68] text-white text-xs font-bold transition"
                >
                  Send Join Request
                </button>
              </form>
            ) : (
              <p className="text-sm text-stone-500">This trip is not accepting new requests.</p>
            )}
          </div>
        )}

        {/* Collaborative Plan & Costs / Ledger & Settlement / Ratings (Members) vs Summary Plan (Non-Members) */}
        {!trip.previewOnly && trip.isMember && session?.user?.id ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 bg-white rounded-2xl border border-stone-200 p-1.5">
              {[
                { id: "plan" as const, label: "Plan & Costs" },
                { id: "ledger" as const, label: "Ledger & Settlement" },
                { id: "ratings" as const, label: "Ratings" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                    activeTab === tab.id
                      ? "bg-[#1d4f86] text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "plan" && (
              <PlanAndCostsTab
                tripId={trip.id}
                tripStatus={trip.status}
                currentUserId={session.user.id}
                viewerRole={trip.viewerRole}
                lineItems={trip.lineItems}
                addRequests={trip.addRequests || []}
                onRefresh={loadTrip}
              />
            )}

            {activeTab === "ledger" && (
              <LedgerAndSettlementTab
                tripId={trip.id}
                tripStatus={trip.status}
                hostId={trip.host.id}
                currentUserId={session.user.id}
                viewerRole={trip.viewerRole}
                lineItems={trip.lineItems}
                onRefreshTrip={loadTrip}
              />
            )}

            {activeTab === "ratings" && (
              <RatingsTab tripId={trip.id} tripStatus={trip.status} />
            )}
          </div>
        ) : (
          !trip.previewOnly && (
            <div className="tilt-card card-paper bg-white rounded-3xl border border-stone-200 p-6">
              <h2 className="text-base font-bold text-stone-900 mb-4">
                Planned Line Items ({trip.lineItems.length})
              </h2>
              {trip.lineItems.length === 0 ? (
                <p className="text-xs text-stone-500">No line items added yet.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {trip.lineItems.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{item.title}</p>
                        <p className="text-xs text-stone-500">
                          {item.category} {item.dayNumber ? `· Day ${item.dayNumber}` : ""}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-stone-900">
                        ৳{item.estimatedTotal.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {/* Host: Pending Join Requests */}
        {trip.isHost && trip.joinRequests.length > 0 && (
          <div className="tilt-card card-paper bg-white rounded-3xl border border-stone-200 p-6">
            <h2 className="text-base font-bold text-stone-900 mb-4">
              Pending Join Requests ({trip.joinRequests.length})
            </h2>
            <div className="space-y-4">
              {trip.joinRequests.map((jr) => {
                const rep = jr.user.reputation;
                const totalDisputesLost =
                  (rep?.disputesLostAsPayer ?? 0) + (rep?.disputesLostAsDisputer ?? 0);
                return (
                  <div
                    key={jr.id}
                    className="p-4 rounded-2xl border border-stone-200 bg-stone-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/users/${jr.user.id}`}
                          className="font-bold text-sm text-stone-900 hover:text-[#1d4f86] hover:underline"
                        >
                          {jr.user.fullName}
                        </Link>
                        {jr.user.kycStatus === "verified" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <ShieldCheck size={11} /> ID Reviewed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        Trips: {rep?.tripsCompleted ?? 0} · Rating:{" "}
                        {rep ? Number(rep.avgRating).toFixed(1) : "0.0"} · Disputes lost:{" "}
                        {totalDisputesLost}
                      </p>
                      {jr.introMessage && (
                        <p className="text-xs text-stone-700 mt-2 italic">
                          &ldquo;{jr.introMessage}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleRespondRequest(jr.id, "reject")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-bold"
                      >
                        <X size={14} /> Reject
                      </button>
                      <button
                        onClick={() => handleRespondRequest(jr.id, "accept")}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#1d4f86] text-white text-xs font-bold"
                      >
                        <Check size={14} /> Accept
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Members List (Members Only) */}
        {trip.isMember && (
          <div className="bg-white rounded-3xl border border-stone-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900">
                Active Members ({trip.members.length})
              </h2>
              {!trip.isHost && ["published", "forming", "locked"].includes(trip.status) && (
                <button
                  onClick={handleLeave}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  Leave Trip
                </button>
              )}
            </div>
            <div className="divide-y divide-stone-100">
              {trip.members.map((m) => (
                <div key={m.userId} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-stone-900">
                      {m.user.fullName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold uppercase">
                      {m.role}
                    </span>
                  </div>
                  {trip.isHost && m.userId !== trip.host.id && (
                    <div className="flex items-center gap-2">
                      {m.role === "member" ? (
                        <button
                          onClick={() =>
                            handleMemberAction(m.userId, "promote_moderator")
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-600 hover:text-[#1d4f86]"
                        >
                          <Crown size={12} /> Make Mod
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            handleMemberAction(m.userId, "demote_member")
                          }
                          className="text-[11px] font-bold text-stone-500 hover:text-stone-800"
                        >
                          Demote
                        </button>
                      )}
                      {["published", "forming", "locked"].includes(trip.status) && (
                        <button
                          onClick={() => handleMemberAction(m.userId, "kick")}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          <UserMinus size={12} /> Kick
                        </button>
                      )}
                      {trip.status === "in_progress" && (
                        <button
                          onClick={() =>
                            handleMemberAction(m.userId, "depart_mid_trip")
                          }
                          className="text-[11px] font-bold text-amber-700 hover:underline"
                        >
                          Mark Departed
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

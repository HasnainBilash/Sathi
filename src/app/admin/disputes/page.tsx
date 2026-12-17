"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ShieldAlert, CheckCircle2, XCircle, ExternalLink } from "lucide-react";

interface EscalatedDispute {
  id: string;
  tripId: string;
  noticeType: string;
  amount: number;
  status: string;
  transactionId: string | null;
  note: string | null;
  createdAt: string;
  trip: { id: string; title: string };
  payer: { id: string; fullName: string; email: string };
  events: Array<{
    id: string;
    eventType: string;
    note: string | null;
    createdAt: string;
    actor: { id: string; fullName: string } | null;
  }>;
}

export default function AdminDisputesPage() {
  const { data: session, status } = useSession();
  const [disputes, setDisputes] = useState<EscalatedDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});

  const loadDisputes = async () => {
    setError("");
    const res = await fetch("/api/admin/disputes");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load escalated disputes");
    } else {
      setDisputes(data.disputes || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "admin") {
      fetch("/api/admin/disputes")
        .then(async (r) => ({ ok: r.ok, data: await r.json() }))
        .then(({ ok, data }) => {
          if (!ok) setError(data.error || "Unable to load escalated disputes");
          else setDisputes(data.disputes || []);
          setLoading(false);
        })
        .catch(() => {
          setError("Network error");
          setLoading(false);
        });
    }
  }, [status, session]);

  const handleResolve = async (
    noticeId: string,
    decision: "resolution_upheld" | "resolution_rejected"
  ) => {
    setError("");
    setFeedback("");
    const res = await fetch(`/api/admin/disputes/${noticeId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        note: noteMap[noticeId] || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to resolve dispute");
      return;
    }
    setFeedback(
      `Dispute resolved as ${decision === "resolution_upheld" ? "UPHELD" : "REJECTED"}.`
    );
    await loadDisputes();
  };

  if (status === "loading") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading escalated disputes...</p>
      </div>
    );
  }

  if (session?.user?.role !== "admin") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent px-4">
        <div className="max-w-md bg-white rounded-3xl border border-stone-200 p-8 text-center">
          <ShieldAlert className="mx-auto text-rose-600 mb-3" size={28} />
          <h1 className="text-xl font-bold text-stone-900">Admin Access Only</h1>
          <p className="text-sm text-stone-600 mt-2">
            Only administrators can review escalated payment disputes.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading escalated disputes...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              Escalated Dispute Queue
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Disputes where the trip host is payer or disputer are escalated here
              to avoid conflict of interest.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/kyc"
              className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              KYC Queue
            </Link>
            <Link
              href="/admin/reports"
              className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Safety Reports
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {error}
          </div>
        )}
        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {feedback}
          </div>
        )}

        {disputes.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600 mb-2" size={28} />
            <p className="font-bold text-stone-900">No escalated disputes</p>
            <p className="text-sm text-stone-500 mt-1">
              All escalated payment disputes have been resolved.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {disputes.map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                        Escalated
                      </span>
                      <span className="text-xs font-bold uppercase text-stone-500">
                        {d.noticeType}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-stone-900 mt-1.5">
                      {d.trip.title} — ৳{d.amount.toLocaleString()}
                    </h2>
                    <p className="text-xs text-stone-600 mt-0.5">
                      Payer: <strong>{d.payer.fullName}</strong> ({d.payer.email})
                      {d.transactionId && ` · TrxID: ${d.transactionId}`}
                    </p>
                    {d.note && (
                      <p className="text-xs text-stone-600 mt-1">{d.note}</p>
                    )}
                  </div>
                  <Link
                    href={`/trips/${d.tripId}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1d4f86] hover:underline"
                  >
                    Open Trip <ExternalLink size={12} />
                  </Link>
                </div>

                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Immutable Event Trail
                  </p>
                  {d.events.map((ev) => (
                    <p key={ev.id} className="text-xs text-stone-700">
                      <span className="font-bold">
                        {ev.eventType.replace(/_/g, " ")}
                      </span>{" "}
                      by {ev.actor?.fullName || "System"} ·{" "}
                      {new Date(ev.createdAt).toLocaleString("en-GB")}
                      {ev.note && (
                        <span className="italic text-stone-600">
                          {" "}
                          — &ldquo;{ev.note}&rdquo;
                        </span>
                      )}
                    </p>
                  ))}
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={noteMap[d.id] || ""}
                    onChange={(e) =>
                      setNoteMap((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    placeholder="Admin resolution note (recommended)"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolve(d.id, "resolution_upheld")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                    >
                      <CheckCircle2 size={14} /> Uphold Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(d.id, "resolution_rejected")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800"
                    >
                      <XCircle size={14} /> Reject Payment
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

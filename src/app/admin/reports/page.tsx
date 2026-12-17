"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ShieldAlert, Flag, CheckCircle2 } from "lucide-react";

interface ReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
  reporter: { id: string; fullName: string; email: string };
  reviewer: { id: string; fullName: string } | null;
}

export default function AdminReportsPage() {
  const { data: session, status } = useSession();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadReports = async () => {
    const res = await fetch("/api/admin/reports");
    const data = await res.json();
    if (!res.ok) setError(data.error || "Unable to load reports");
    else setReports(data.reports || []);
    setLoading(false);
  };

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "admin") {
      fetch("/api/admin/reports")
        .then(async (r) => ({ ok: r.ok, data: await r.json() }))
        .then(({ ok, data }) => {
          if (!ok) setError(data.error || "Unable to load reports");
          else setReports(data.reports || []);
          setLoading(false);
        })
        .catch(() => {
          setError("Network error");
          setLoading(false);
        });
    }
  }, [status, session]);

  const handleAction = async (
    id: string,
    nextStatus: "reviewed" | "actioned" | "dismissed"
  ) => {
    setError("");
    setFeedback("");
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update report");
      return;
    }
    setFeedback(`Report marked as ${nextStatus}.`);
    await loadReports();
  };

  if (status === "loading") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading safety reports...</p>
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
            Only administrators can review safety reports.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading safety reports...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              Safety Reports Queue
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Review flagged users, trips, and payment notices.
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
              href="/admin/disputes"
              className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Disputes Queue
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

        {reports.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600 mb-2" size={28} />
            <p className="font-bold text-stone-900">No safety reports</p>
            <p className="text-sm text-stone-500 mt-1">
              Everything looks clear right now.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Flag size={14} className="text-rose-600" />
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
                        {r.targetType.replace("_", " ")}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 capitalize">
                        {r.status}
                      </span>
                    </div>
                    <p className="text-sm text-stone-900 mt-2 font-medium">
                      {r.reason}
                    </p>
                    <p className="text-xs text-stone-500 mt-1">
                      Reported by <strong>{r.reporter.fullName}</strong> (
                      {r.reporter.email}) ·{" "}
                      {new Date(r.createdAt).toLocaleString("en-GB")}
                    </p>
                    <p className="text-[11px] font-mono text-stone-400 mt-0.5">
                      Target ID: {r.targetId}
                    </p>
                  </div>
                </div>

                {r.status === "pending" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAction(r.id, "reviewed")}
                      className="px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 text-sky-800 text-xs font-bold"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(r.id, "actioned")}
                      className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold"
                    >
                      Mark Actioned
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(r.id, "dismissed")}
                      className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-bold"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

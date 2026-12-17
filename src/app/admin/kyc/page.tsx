"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, Check, X } from "lucide-react";

interface PendingSubmission {
  id: string;
  documentType: "nid" | "passport";
  documentFrontUrl: string | null;
  documentBackUrl: string | null;
  selfieUrl: string | null;
  status: string;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    gender: string;
  };
}

export default function AdminKycPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<PendingSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
  const [actionMsg, setActionMsg] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated" && session?.user?.role !== "admin") {
      router.push("/trips");
    }
  }, [status, session, router]);

  const reloadQueue = async () => {
    const res = await fetch("/api/admin/kyc");
    if (res.ok) {
      const data = await res.json();
      setSubmissions(data.submissions || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (session?.user?.role !== "admin") return;
    const controller = new AbortController();
    fetch("/api/admin/kyc", { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        setSubmissions(data.submissions || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => controller.abort();
  }, [session?.user?.role]);

  const handleReview = async (id: string, decision: "approved" | "rejected") => {
    setActionMsg("");
    const reason = rejectReason[id] || "";
    if (decision === "rejected" && !reason.trim()) {
      setActionMsg("Please enter a rejection reason before rejecting.");
      return;
    }

    const res = await fetch(`/api/admin/kyc/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, rejectionReason: reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error || "Review failed");
      return;
    }

    setActionMsg(`Submission ${decision} successfully.`);
    await reloadQueue();
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading admin KYC queue...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-transparent py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black text-stone-900 flex items-center gap-2">
              <ShieldCheck className="text-[#1d4f86]" /> Admin KYC Review Queue
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              Verify name, selfie liveness match, and document authenticity before approving.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/disputes"
              className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Disputes Queue
            </Link>
            <Link
              href="/admin/reports"
              className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Safety Reports
            </Link>
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {submissions.length} Pending
            </span>
          </div>
        </div>

        {actionMsg && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-stone-900 text-white text-sm">
            {actionMsg}
          </div>
        )}

        {submissions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
            No pending KYC submissions in the queue.
          </div>
        ) : (
          <div className="space-y-6">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6"
              >
                <div className="flex flex-wrap justify-between gap-4 border-b border-stone-100 pb-4 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-stone-900">{sub.user.fullName}</h2>
                    <p className="text-xs text-stone-500">
                      {sub.user.email} · {sub.user.phone} · Gender: {sub.user.gender}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-bold uppercase">
                      {sub.documentType}
                    </span>
                    <p className="text-[11px] text-stone-400 mt-1">
                      Submitted {new Date(sub.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                  {(["front", "back", "selfie"] as const).map((field) => {
                    const hasUrl =
                      field === "front"
                        ? sub.documentFrontUrl
                        : field === "back"
                          ? sub.documentBackUrl
                          : sub.selfieUrl;
                    return (
                      <div key={field} className="border border-stone-200 rounded-xl p-3 bg-stone-50">
                        <p className="text-xs font-bold uppercase text-stone-500 mb-2">{field}</p>
                        {hasUrl ? (
                          hasUrl.includes("sample-") ? (
                            <p className="text-xs text-stone-500 italic">
                              Seed placeholder ({hasUrl})
                            </p>
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/api/admin/kyc/${sub.id}/media?field=${field}`}
                              alt={`${field} preview`}
                              className="w-full h-36 object-cover rounded-lg border border-stone-200"
                            />
                          )
                        ) : (
                          <p className="text-xs text-stone-400">Not provided</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <input
                    type="text"
                    placeholder="Rejection reason (required if rejecting)"
                    value={rejectReason[sub.id] || ""}
                    onChange={(e) =>
                      setRejectReason({ ...rejectReason, [sub.id]: e.target.value })
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                  <button
                    onClick={() => handleReview(sub.id, "rejected")}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold transition"
                  >
                    <X size={16} /> Reject
                  </button>
                  <button
                    onClick={() => handleReview(sub.id, "approved")}
                    className="btn-shine inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-[#1d4f86] hover:bg-[#173d68] text-white text-sm font-bold transition"
                  >
                    <Check size={16} /> Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

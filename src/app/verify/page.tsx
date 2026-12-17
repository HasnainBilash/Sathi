"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Clock,
  AlertTriangle,
  Upload,
  CheckCircle2,
} from "lucide-react";

interface KycStatusResponse {
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  latestSubmission: {
    id: string;
    documentType: "nid" | "passport";
    status: "pending" | "approved" | "rejected";
    rejectionReason: string | null;
    reviewedAt: string | null;
    createdAt: string;
  } | null;
}

export default function VerifyPage() {
  const { data: session, status: authStatus, update } = useSession();
  const router = useRouter();

  const [kycInfo, setKycInfo] = useState<KycStatusResponse | null>(null);
  const [documentType, setDocumentType] = useState<"nid" | "passport">("nid");
  const [documentNumber, setDocumentNumber] = useState("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.push("/login");
    }
  }, [authStatus, router]);

  const loadStatus = async () => {
    const res = await fetch("/api/kyc/status");
    if (res.ok) {
      const data = await res.json();
      setKycInfo(data);
    }
  };

  useEffect(() => {
    if (!session?.user?.id) return;
    const controller = new AbortController();
    fetch("/api/kyc/status", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setKycInfo(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [session?.user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!documentNumber.trim() || !frontFile || !selfieFile) {
      setError("Document number, ID front photo, and selfie holding ID are required.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("documentType", documentType);
      formData.append("documentNumber", documentNumber.trim());
      formData.append("documentFront", frontFile);
      if (backFile) formData.append("documentBack", backFile);
      formData.append("selfie", selfieFile);

      const res = await fetch("/api/kyc/submit", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Submission failed");
        return;
      }

      setSuccessMsg("Your KYC documents have been submitted for manual review.");
      await update();
      await loadStatus();
    } catch {
      setError("Network error while submitting KYC");
    } finally {
      setSubmitting(false);
    }
  };

  if (authStatus === "loading" || !kycInfo) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500 font-medium">Loading verification status...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-transparent py-10 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-black text-stone-900 tracking-tight">
            Identity Verification (KYC)
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Manual ID review keeps TripTrust accountable. Your badge reads{" "}
            <span className="font-semibold text-stone-800">&ldquo;ID Reviewed&rdquo;</span>{" "}
            once approved.
          </p>
        </div>

        {kycInfo.kycStatus === "verified" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 flex items-start gap-4">
            <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={24} />
            <div>
              <h2 className="font-bold text-emerald-900">Identity Verified (ID Reviewed)</h2>
              <p className="text-sm text-emerald-800 mt-1">
                Your identity document has been reviewed. You can now post trips,
                request to join groups, and participate in shared cost tracking.
              </p>
            </div>
          </div>
        )}

        {kycInfo.kycStatus === "pending" && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-4">
            <Clock className="text-amber-600 shrink-0 mt-0.5" size={24} />
            <div>
              <h2 className="font-bold text-amber-900">Submission Under Manual Review</h2>
              <p className="text-sm text-amber-800 mt-1">
                Our team is reviewing your{" "}
                {kycInfo.latestSubmission?.documentType.toUpperCase()} and selfie.
                You can continue browsing trips in preview mode while you wait.
              </p>
            </div>
          </div>
        )}

        {kycInfo.kycStatus === "rejected" && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 mb-6 flex items-start gap-3">
            <AlertTriangle className="text-rose-600 shrink-0 mt-0.5" size={22} />
            <div>
              <h2 className="font-bold text-rose-900">Previous Submission Rejected</h2>
              <p className="text-sm text-rose-800 mt-1">
                Reason: {kycInfo.latestSubmission?.rejectionReason || "Please resubmit clearer photos."}
              </p>
            </div>
          </div>
        )}

        {(kycInfo.kycStatus === "unverified" || kycInfo.kycStatus === "rejected") && (
          <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 mt-4">
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl mb-5 text-sm">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl mb-5 text-sm">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-2">
                  Document Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(["nid", "passport"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDocumentType(type)}
                      className={`py-2.5 px-4 rounded-xl border text-sm font-semibold transition ${
                        documentType === type
                          ? "bg-[#1d4f86] text-white border-[#1d4f86]"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      {type === "nid" ? "Bangladesh NID" : "Passport"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">
                  {documentType === "nid" ? "NID Number (10, 13, or 17 digits)" : "Passport Number"}
                </label>
                <input
                  type="text"
                  required
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder={documentType === "nid" ? "e.g. 1995261234567" : "e.g. A01234567"}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d4f86]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">
                    ID Front Photo *
                  </label>
                  <label className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-stone-300 cursor-pointer hover:bg-stone-50 text-xs text-stone-600">
                    <Upload size={16} className="text-[#1d4f86]" />
                    <span className="truncate">{frontFile ? frontFile.name : "Upload front image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setFrontFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">
                    ID Back Photo {documentType === "nid" ? "(Recommended)" : "(Optional)"}
                  </label>
                  <label className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-stone-300 cursor-pointer hover:bg-stone-50 text-xs text-stone-600">
                    <Upload size={16} className="text-stone-400" />
                    <span className="truncate">{backFile ? backFile.name : "Upload back image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setBackFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">
                  Selfie Holding Your ID *
                </label>
                <label className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-stone-300 cursor-pointer hover:bg-stone-50 text-xs text-stone-600">
                  <Upload size={16} className="text-[#1d4f86]" />
                  <span className="truncate">{selfieFile ? selfieFile.name : "Upload selfie holding ID"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setSelfieFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-stone-600 flex items-start gap-2">
                <ShieldCheck size={16} className="text-[#1d4f86] shrink-0 mt-0.5" />
                <span>
                  Documents are stored encrypted in private storage, never exposed publicly,
                  and raw images are purged 30 days after verification.
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-shine w-full py-3 rounded-xl bg-[#1d4f86] hover:bg-[#173d68] text-white font-bold text-sm transition disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit for Manual Review"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

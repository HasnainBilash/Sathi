"use client";

import { useEffect, useState } from "react";
import { useRouteId } from "@/lib/useRouteId";
import Link from "next/link";
import { ShieldCheck, FileText, Phone } from "lucide-react";

interface ManifestData {
  tripId: string;
  title: string;
  destination: string[] | string;
  startDate: string;
  endDate: string;
  status: string;
  lockedAt: string | null;
  participants: Array<{
    fullName: string;
    role: string;
    kycStatus: string;
    phone: string;
    emergencyContact: { name?: string; phone?: string } | null;
  }>;
}

export default function TripManifestPage() {
  const tripId = useRouteId(/\/trips\/([^/]+)(?:\/manifest)?$/);
  const [manifest, setManifest] = useState<ManifestData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/trips/${tripId}/manifest`, { signal: controller.signal })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!ok) setError(data.error || "Unable to load manifest");
        else setManifest(data.manifest);
      })
      .catch(() => setError("Failed to fetch manifest"));
    return () => controller.abort();
  }, [tripId]);

  if (error) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-transparent px-4">
        <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center max-w-md">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <Link
            href={`/trips/${tripId}`}
            className="inline-block mt-4 text-xs font-bold text-[#1d4f86] underline"
          >
            ← Back to Trip
          </Link>
        </div>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-transparent">
        <p className="text-sm text-stone-500">Loading trip manifest...</p>
      </div>
    );
  }

  const destLabel = Array.isArray(manifest.destination)
    ? manifest.destination.join(" → ")
    : String(manifest.destination);

  return (
    <div className="min-h-[85vh] bg-transparent py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-100 pb-4 mb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1d4f86] flex items-center gap-1.5">
              <FileText size={14} /> Official Trip Manifest
            </p>
            <h1 className="text-2xl font-black text-stone-900 mt-1">{manifest.title}</h1>
            <p className="text-xs text-stone-600 mt-1">
              {destLabel} · {new Date(manifest.startDate).toLocaleDateString()} –{" "}
              {new Date(manifest.endDate).toLocaleDateString()}
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            Print / Save PDF
          </button>
        </div>

        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
          Verified Roster ({manifest.participants.length})
        </h2>
        <div className="divide-y divide-stone-100">
          {manifest.participants.map((p, i) => (
            <div key={i} className="py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-stone-900">{p.fullName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold uppercase">
                    {p.role}
                  </span>
                  {p.kycStatus === "verified" && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 text-[10px] font-bold">
                      <ShieldCheck size={12} /> ID Reviewed
                    </span>
                  )}
                </div>
                {p.emergencyContact?.phone && (
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Emergency: {p.emergencyContact.name || "Contact"} ({p.emergencyContact.phone})
                  </p>
                )}
              </div>
              <span className="text-xs text-stone-600 flex items-center gap-1">
                <Phone size={12} /> {p.phone}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-stone-100 flex justify-between items-center">
          <Link
            href={`/trips/${manifest.tripId}`}
            className="text-xs font-bold text-[#1d4f86] hover:underline"
          >
            ← Back to Trip Workspace
          </Link>
          <span className="text-[11px] text-stone-400">
            Status: {manifest.status.toUpperCase()}
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Lock, Sparkles, Flag } from "lucide-react";

interface DraftItem {
  title: string;
  category: "transport" | "accommodation" | "food" | "activity" | "other";
  dayNumber: string;
  estimatedTotal: string;
  confidence?: "low" | "medium" | "high";
  rangeMin?: number;
  rangeMax?: number;
  note?: string;
  flaggedOutdated?: boolean;
}

export default function NewTripPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [maxMembers, setMaxMembers] = useState("8");
  const [genderPreference, setGenderPreference] = useState<
    "mixed" | "women_only" | "men_only"
  >("mixed");
  const [joinDeadline, setJoinDeadline] = useState("");
  const [ackHours, setAckHours] = useState("48");

  const [items, setItems] = useState<DraftItem[]>([
    { title: "Group Transport", category: "transport", dayNumber: "1", estimatedTotal: "8000" },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [aiCredits, setAiCredits] = useState<{
    remaining: number;
    monthlyLimit: number;
    tierLabel: string;
  } | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.kycStatus === "verified") {
      fetch("/api/ai/draft-plan")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) {
            setAiCredits({
              remaining: data.remaining,
              monthlyLimit: data.monthlyLimit,
              tierLabel: data.tierLabel,
            });
          }
        })
        .catch(() => {});
    }
  }, [status, session]);

  const handleGenerateAiPlan = async () => {
    setError("");
    setAiSummary("");
    setAiLoading(true);
    try {
      const msPerDay = 1000 * 60 * 60 * 24;
      const days =
        startDate && endDate
          ? Math.max(
              1,
              Math.round(
                (new Date(endDate).getTime() - new Date(startDate).getTime()) /
                  msPerDay
              ) + 1
            )
          : 3;

      const res = await fetch("/api/ai/draft-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination: destination || "Sajek Valley",
          days,
          groupSize: Number(maxMembers) || 6,
          prompt: aiPrompt,
          existingItems: items
            .filter((i) => i.title.trim())
            .map((i) => ({
              title: i.title,
              category: i.category,
              estimatedTotal: Number(i.estimatedTotal) || 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to generate AI plan.");
        if (typeof data.remaining === "number" && aiCredits) {
          setAiCredits({ ...aiCredits, remaining: data.remaining });
        }
        return;
      }

      const generated: DraftItem[] = (data.plan?.items || []).map(
        (it: {
          title: string;
          category: DraftItem["category"];
          dayNumber: number;
          estimatedTotal: number;
          confidence: "low" | "medium" | "high";
          rangeMin: number;
          rangeMax: number;
          note: string;
        }) => ({
          title: it.title,
          category: it.category,
          dayNumber: String(it.dayNumber || 1),
          estimatedTotal: String(it.estimatedTotal || 0),
          confidence: it.confidence,
          rangeMin: it.rangeMin,
          rangeMax: it.rangeMax,
          note: it.note,
          flaggedOutdated: false,
        })
      );
      if (generated.length > 0) {
        setItems(generated);
      }
      setAiSummary(data.plan?.summary || "");
      if (typeof data.remaining === "number") {
        setAiCredits({
          remaining: data.remaining,
          monthlyLimit: data.monthlyLimit ?? aiCredits?.monthlyLimit ?? 3,
          tierLabel: data.tierLabel ?? aiCredits?.tierLabel ?? "Free",
        });
      }
    } catch {
      setError("Network error while calling AI planner.");
    } finally {
      setAiLoading(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#fafaf9]">
        <p className="text-sm text-stone-500">Loading...</p>
      </div>
    );
  }

  if (session?.user?.kycStatus !== "verified") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#fafaf9] px-4">
        <div className="max-w-md bg-white rounded-3xl border border-stone-200 p-8 text-center">
          <Lock className="mx-auto text-amber-600 mb-3" size={28} />
          <h1 className="text-xl font-bold text-stone-900">KYC Verification Required</h1>
          <p className="text-sm text-stone-600 mt-2 mb-5">
            Only ID-reviewed travelers can post group trips.
          </p>
          <Link
            href="/verify"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#155e39] text-white text-sm font-bold"
          >
            Complete KYC Verification
          </Link>
        </div>
      </div>
    );
  }

  const addItem = () => {
    setItems([
      ...items,
      { title: "", category: "other", dayNumber: "1", estimatedTotal: "" },
    ]);
  };

  const removeItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const updateItem = (idx: number, patch: Partial<DraftItem>) => {
    setItems(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleSubmit = async (publishNow: boolean) => {
    setError("");
    if (!title.trim() || !destination.trim() || !startDate || !endDate) {
      setError("Please fill in title, destination, start date, and end date.");
      return;
    }

    const validItems = items
      .filter((i) => i.title.trim() && Number(i.estimatedTotal) >= 0)
      .map((i) => ({
        title: i.title.trim(),
        category: i.category,
        dayNumber: i.dayNumber ? Number(i.dayNumber) : null,
        estimatedTotal: Number(i.estimatedTotal),
      }));

    if (publishNow && validItems.length < 1) {
      setError("Add at least 1 line item with an estimated cost before publishing.");
      return;
    }

    setSubmitting(true);
    try {
      const destArray = destination
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const createRes = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          destination: destArray,
          startDate,
          endDate,
          maxMembers: maxMembers ? Number(maxMembers) : null,
          genderPreference,
          joinDeadline: joinDeadline || undefined,
          paymentAckDeadlineHours: Number(ackHours) || 48,
          lineItems: validItems,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        setError(createData.error || "Failed to create trip");
        return;
      }

      const tripId = createData.trip.id;

      if (publishNow) {
        const pubRes = await fetch(`/api/trips/${tripId}/transition`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish" }),
        });
        const pubData = await pubRes.json();
        if (!pubRes.ok) {
          setError(pubData.error || "Saved as draft, but publish failed");
          router.push(`/trips/${tripId}`);
          return;
        }
      }

      router.push(`/trips/${tripId}`);
    } catch {
      setError("Network error while creating trip");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] bg-[#fafaf9] py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-black text-stone-900 tracking-tight mb-1">
          Post a Group Trip
        </h1>
        <p className="text-sm text-stone-600 mb-6">
          Build an itemized plan with transparent BDT estimates. You can save as a draft or publish right away.
        </p>

        {error && (
          <div className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        )}

        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6">
          {/* Step 1: Basic Info */}
          <div className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-500">
              1. Basic Trip Info
            </h2>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Trip Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bandarban Boga Lake & Keokradong Trek"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Destinations (comma-separated) *
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Ruma, Boga Lake, Keokradong"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Start Date *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">End Date *</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Max Members (leave blank for no limit)
                </label>
                <input
                  type="number"
                  min="2"
                  value={maxMembers}
                  onChange={(e) => setMaxMembers(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Gender Preference
                </label>
                <select
                  value={genderPreference}
                  onChange={(e) =>
                    setGenderPreference(
                      e.target.value as "mixed" | "women_only" | "men_only"
                    )
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                >
                  <option value="mixed">Mixed</option>
                  <option value="women_only">Women-Only</option>
                  <option value="men_only">Men-Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Step 2: Initial Line Items */}
          <div className="space-y-3 pt-4 border-t border-stone-100">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-stone-500">
                2. Initial Plan &amp; Cost Estimates (BDT)
              </h2>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#155e39] hover:underline"
              >
                <Plus size={14} /> Add Item
              </button>
            </div>

            {/* Host-Only AI Itinerary Planner */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Sparkles size={14} className="text-[#155e39]" /> AI Itinerary Assistant (Host-Only)
                </span>
                {aiCredits && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800">
                    {aiCredits.tierLabel}: {aiCredits.remaining}/{aiCredits.monthlyLimit} credits left
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Budget 3-day Sajek trip from Dhaka with Chander Gari & hilltop resort"
                  className="flex-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleGenerateAiPlan}
                  className="px-4 py-2 rounded-xl bg-[#155e39] text-white text-xs font-bold hover:bg-[#114b2d] disabled:opacity-50 shrink-0"
                >
                  {aiLoading ? "Planning..." : "Generate Draft"}
                </button>
              </div>
              {aiSummary && (
                <p className="text-[11px] text-emerald-900 leading-relaxed">{aiSummary}</p>
              )}
              {aiCredits && aiCredits.remaining === 0 && (
                <p className="text-[11px] font-semibold text-amber-800">
                  You&apos;ve used all monthly AI credits on {aiCredits.tierLabel}. Edit items manually below or upgrade to Plus/Pro.
                </p>
              )}
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="space-y-1.5 bg-stone-50 p-3 rounded-xl border border-stone-200">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Item title"
                    value={item.title}
                    onChange={(e) => updateItem(idx, { title: e.target.value })}
                    className="sm:col-span-5 px-3 py-2 rounded-lg border border-stone-200 text-xs bg-white"
                  />
                  <select
                    value={item.category}
                    onChange={(e) =>
                      updateItem(idx, {
                        category: e.target.value as DraftItem["category"],
                      })
                    }
                    className="sm:col-span-3 px-2 py-2 rounded-lg border border-stone-200 text-xs bg-white"
                  >
                    <option value="transport">Transport</option>
                    <option value="accommodation">Stay</option>
                    <option value="food">Food</option>
                    <option value="activity">Activity</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="number"
                    placeholder="৳ Total"
                    value={item.estimatedTotal}
                    onChange={(e) =>
                      updateItem(idx, { estimatedTotal: e.target.value })
                    }
                    className="sm:col-span-3 px-3 py-2 rounded-lg border border-stone-200 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="sm:col-span-1 text-stone-400 hover:text-rose-600 flex justify-center"
                    title="Remove item"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                {(item.confidence || item.note) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600 px-1">
                    <span>
                      {item.confidence && (
                        <strong className="uppercase text-[10px] mr-1.5 text-stone-700">
                          {item.confidence} confidence
                        </strong>
                      )}
                      {item.rangeMin !== undefined && item.rangeMax !== undefined && (
                        <span className="mr-1.5">
                          Range ৳{item.rangeMin.toLocaleString()}–৳{item.rangeMax.toLocaleString()} ·
                        </span>
                      )}
                      {item.note}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(idx, { flaggedOutdated: !item.flaggedOutdated })
                      }
                      className={`inline-flex items-center gap-1 font-semibold ${
                        item.flaggedOutdated ? "text-amber-700" : "text-stone-500 hover:text-amber-700"
                      }`}
                    >
                      <Flag size={11} />
                      {item.flaggedOutdated ? "Flagged outdated" : "Flag outdated price"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Step 3: Deadlines */}
          <div className="space-y-4 pt-4 border-t border-stone-100">
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-500">
              3. Deadlines
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Join Deadline (optional)
                </label>
                <input
                  type="datetime-local"
                  value={joinDeadline}
                  onChange={(e) => setJoinDeadline(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Payment Ack Window (hours)
                </label>
                <input
                  type="number"
                  min="12"
                  value={ackHours}
                  onChange={(e) => setAckHours(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="flex-1 py-3 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold text-sm transition"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              className="flex-1 py-3 rounded-xl bg-[#155e39] hover:bg-[#114b2d] text-white font-bold text-sm transition"
            >
              {submitting ? "Publishing..." : "Publish Trip"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

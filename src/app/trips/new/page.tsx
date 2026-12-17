"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bus,
  Check,
  Flag,
  Loader2,
  Lock,
  MapPin,
  MoreHorizontal,
  Plus,
  Sparkles,
  Tent,
  UtensilsCrossed,
  Trash2,
  Wallet,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

type Category = "transport" | "accommodation" | "food" | "activity" | "other";
type Confidence = "low" | "medium" | "high";

interface DraftItem {
  title: string;
  category: Category;
  dayNumber: string;
  estimatedTotal: string;
  confidence?: Confidence;
  rangeMin?: number;
  rangeMax?: number;
  note?: string;
  flaggedOutdated?: boolean;
}

const CATEGORY_META: Record<
  Category,
  { label: string; className: string; icon: "bus" | "bed" | "food" | "tent" | "dots" }
> = {
  transport: { label: "Transport", className: "bg-sea/10 text-sea", icon: "bus" },
  accommodation: { label: "Stay", className: "bg-emerald-100 text-emerald-800", icon: "bed" },
  food: { label: "Food", className: "bg-clay/10 text-clay", icon: "food" },
  activity: { label: "Activity", className: "bg-amber-100 text-amber-900", icon: "tent" },
  other: { label: "Other", className: "bg-stone-200 text-stone-700", icon: "dots" },
};

const CATEGORY_OPTIONS: Category[] = [
  "transport",
  "accommodation",
  "food",
  "activity",
  "other",
];

const STORAGE_KEY = "sathi:trip-draft:v1";
const INITIAL_ITEM: DraftItem = {
  title: "Group Transport",
  category: "transport",
  dayNumber: "1",
  estimatedTotal: "8000",
};

interface StoredTripDraft {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  maxMembers: string;
  genderPreference: "mixed" | "women_only" | "men_only";
  joinDeadline: string;
  ackHours: string;
  items: DraftItem[];
  aiPrompt: string;
  aiSummary: string;
}

function readTripDraft(): StoredTripDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<StoredTripDraft> & {
      genderPreference?: string;
    };
    const gender =
      saved.genderPreference === "women_only" ||
      saved.genderPreference === "men_only" ||
      saved.genderPreference === "mixed"
        ? (saved.genderPreference as StoredTripDraft["genderPreference"])
        : "mixed";
    return {
      title: saved.title ?? "",
      destination: saved.destination ?? "",
      startDate: saved.startDate ?? "",
      endDate: saved.endDate ?? "",
      maxMembers: saved.maxMembers ?? "8",
      genderPreference: gender,
      joinDeadline: saved.joinDeadline ?? "",
      ackHours: saved.ackHours ?? "48",
      items: saved.items?.length ? saved.items : [INITIAL_ITEM],
      aiPrompt: saved.aiPrompt ?? "",
      aiSummary: saved.aiSummary ?? "",
    };
  } catch {
    return null;
  }
}

function daysBetween(start: string, end: string): number {
  if (!start || !end) return 0;
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;
  return Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
}

export default function NewTripPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Read the autosaved draft once, during the client's first render. This
  // avoids a restore effect that fires after the first paint.
  const [draft] = useState(readTripDraft);

  const [title, setTitle] = useState(draft?.title ?? "");
  const [destination, setDestination] = useState(draft?.destination ?? "");
  const [startDate, setStartDate] = useState(draft?.startDate ?? "");
  const [endDate, setEndDate] = useState(draft?.endDate ?? "");
  const [maxMembers, setMaxMembers] = useState(draft?.maxMembers ?? "8");
  const [genderPreference, setGenderPreference] = useState<
    "mixed" | "women_only" | "men_only"
  >(draft?.genderPreference ?? "mixed");
  const [joinDeadline, setJoinDeadline] = useState(draft?.joinDeadline ?? "");
  const [ackHours, setAckHours] = useState(draft?.ackHours ?? "48");

  const [items, setItems] = useState<DraftItem[]>(draft?.items ?? [INITIAL_ITEM]);
  const [step, setStep] = useState(1);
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
  const [draftRestored, setDraftRestored] = useState(Boolean(draft));

  const isVerified = status === "authenticated" && session?.user?.kycStatus === "verified";
  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const safeDays = Math.max(days, 1);
  const itemsWithClampedDays = items.map((item) => {
    const day = Number(item.dayNumber);
    return day > safeDays ? { ...item, dayNumber: String(safeDays) } : item;
  });
  const parsedMax = Number(maxMembers);
  const capacity = Number.isFinite(parsedMax) && parsedMax > 0 ? Math.floor(parsedMax) : 0;
  const validItems = itemsWithClampedDays.filter(
    (item) => item.title.trim() && Number(item.estimatedTotal) >= 0
  );
  const total = validItems.reduce(
    (sum, item) => sum + (Number(item.estimatedTotal) || 0),
    0
  );
  const perPerson = capacity > 0 ? Math.round(total / capacity) : null;
  const incompleteItems = itemsWithClampedDays.filter(
    (item) => !item.title.trim() || item.estimatedTotal === "" || Number(item.estimatedTotal) < 0
  );
  const invalidDates = Boolean(
    startDate &&
      endDate &&
      new Date(endDate).getTime() < new Date(startDate).getTime()
  );

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (!isVerified) return;
    fetch("/api/ai/draft-plan")
      .then((res) => (res.ok ? res.json() : null))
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
  }, [isVerified]);

  useEffect(() => {
    if (!isVerified) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            title,
            destination,
            startDate,
            endDate,
            maxMembers,
            genderPreference,
            joinDeadline,
            ackHours,
            items: itemsWithClampedDays,
            aiPrompt,
            aiSummary,
          })
        );
      } catch {
        // Storage can be unavailable in private mode; the planner still works.
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [
    isVerified,
    title,
    destination,
    startDate,
    endDate,
    maxMembers,
    genderPreference,
    joinDeadline,
    ackHours,
    itemsWithClampedDays,
    aiPrompt,
    aiSummary,
  ]);

  const validateStep = (target: number): string | null => {
    if (target > 1) {
      if (!title.trim()) return "Add a trip title before moving to the plan.";
      if (!destination.trim()) return "Add at least one destination.";
      if (!startDate || !endDate) return "Choose both a start and end date.";
      if (invalidDates) return "The end date must be on or after the start date.";
      if (maxMembers && Number(maxMembers) < 2) {
        return "Max members must be at least 2, or leave it open.";
      }
    }
    if (target > 2) {
      if (validItems.length === 0) {
        return "Add at least one priced line item before publishing. You can still save a draft without one.";
      }
    }
    return null;
  };

  const goNext = () => {
    const message = validateStep(step + 1);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setStep((current) => Math.min(3, current + 1));
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(1, current - 1));
  };

  const jumpTo = (target: number) => {
    const message = validateStep(target);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setStep(target);
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        title: "",
        category: "other",
        dayNumber: String(Math.max(days, 1)),
        estimatedTotal: "",
      },
    ]);
  };

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const updateItem = (index: number, patch: Partial<DraftItem>) => {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    );
  };

  const resetForm = () => {
    setTitle("");
    setDestination("");
    setStartDate("");
    setEndDate("");
    setMaxMembers("8");
    setGenderPreference("mixed");
    setJoinDeadline("");
    setAckHours("48");
    setItems([INITIAL_ITEM]);
    setAiPrompt("");
    setAiSummary("");
    setStep(1);
    setError("");
    setDraftRestored(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors on reset.
    }
  };

  const handleGenerateAiPlan = async () => {
    setError("");
    setAiSummary("");
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/draft-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination: destination || "Sajek Valley",
          days: days || 3,
          groupSize: capacity || 6,
          prompt: aiPrompt,
          existingItems: itemsWithClampedDays
            .filter((item) => item.title.trim())
            .map((item) => ({
              title: item.title,
              category: item.category,
              estimatedTotal: Number(item.estimatedTotal) || 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to generate an AI plan.");
        if (typeof data.remaining === "number" && aiCredits) {
          setAiCredits({ ...aiCredits, remaining: data.remaining });
        }
        return;
      }

      const generated: DraftItem[] = (data.plan?.items || []).map(
        (item: {
          title: string;
          category: Category;
          dayNumber: number;
          estimatedTotal: number;
          confidence: Confidence;
          rangeMin: number;
          rangeMax: number;
          note: string;
        }) => ({
          title: item.title,
          category: item.category,
          dayNumber: String(item.dayNumber || 1),
          estimatedTotal: String(item.estimatedTotal || 0),
          confidence: item.confidence,
          rangeMin: item.rangeMin,
          rangeMax: item.rangeMax,
          note: item.note,
          flaggedOutdated: false,
        })
      );

      if (generated.length === 0) {
        setError("The planner returned no items. Try a shorter prompt or add items manually.");
        return;
      }

      setItems(generated);
      setAiSummary(data.plan?.summary || "");
      if (typeof data.remaining === "number") {
        setAiCredits({
          remaining: data.remaining,
          monthlyLimit: data.monthlyLimit ?? aiCredits?.monthlyLimit ?? 3,
          tierLabel: data.tierLabel ?? aiCredits?.tierLabel ?? "Free",
        });
      }
    } catch {
      setError("Network error while calling the AI planner.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (publishNow: boolean) => {
    setError("");

    if (publishNow) {
      const message = validateStep(3);
      if (message) {
        setError(message);
        setStep(3);
        return;
      }
    }

    if (!title.trim() || !destination.trim() || !startDate || !endDate) {
      setError("Please fill in the title, destination, start date, and end date.");
      return;
    }
    if (invalidDates) {
      setError("The end date must be on or after the start date.");
      return;
    }
    if (publishNow && validItems.length === 0) {
      setError("Add at least one priced line item before publishing.");
      return;
    }

    setSubmitting(true);
    try {
      const destArray = destination
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      const createRes = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          destination: destArray,
          startDate,
          endDate,
          maxMembers: Number(maxMembers) > 0 ? Number(maxMembers) : null,
          genderPreference,
          joinDeadline: joinDeadline || undefined,
          paymentAckDeadlineHours: Number(ackHours) || 48,
          lineItems: validItems.map((item) => ({
            title: item.title.trim(),
            category: item.category,
            dayNumber: item.dayNumber ? Number(item.dayNumber) : null,
            estimatedTotal: Number(item.estimatedTotal),
            description: item.note || null,
          })),
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        setError(createData.error || "Failed to create trip.");
        return;
      }

      const tripId = createData.trip.id as string;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage cleanup failures.
      }

      if (publishNow) {
        const pubRes = await fetch(`/api/trips/${tripId}/transition`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish" }),
        });
        const pubData = await pubRes.json();
        if (!pubRes.ok) {
          setError(pubData.error || "Saved as a draft, but publishing failed.");
          router.push(`/trips/${tripId}`);
          return;
        }
      }

      router.push(`/trips/${tripId}`);
    } catch {
      setError("Network error while creating the trip.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-cream px-4">
        <div className="text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2b6f9e]" />
          <p className="mt-3 text-sm font-semibold text-[#53616e]">Opening your host studio…</p>
        </div>
      </div>
    );
  }

  if (!isVerified) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center bg-cream px-4 py-10">
        <div className="w-full max-w-md rounded-[28px] border border-[#101820]/10 bg-white p-8 text-center shadow-[0_24px_70px_-45px_rgba(12,24,18,0.5)]">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
            <Lock size={24} />
          </span>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-ink">
            KYC verification required
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Only ID-reviewed hosts can post group trips. Verification takes a few
            minutes and unlocks posting, joining, and the full planner.
          </p>
          <Link
            href="/verify"
            className="btn-shine mt-6 inline-flex w-full items-center justify-center rounded-full bg-[#101820] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#1f2937]"
          >
            Complete ID verification
          </Link>
        </div>
      </div>
    );
  }

  const dayOptions = Array.from({ length: Math.max(days, 1) }, (_, index) => index + 1);
  const canPublish = validItems.length > 0 && !invalidDates && title.trim() && destination.trim() && startDate && endDate;

  return (
    <div className="relative min-h-[85vh] overflow-hidden bg-transparent px-4 py-8 sm:px-6 lg:py-12">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#cfe0ea]/40 blur-3xl float-orb" />
      <div className="pointer-events-none absolute -right-20 bottom-32 h-80 w-80 rounded-full bg-[#2f7f9f]/10 blur-3xl float-orb-alt" />
      <div className="relative z-10 mx-auto max-w-7xl">
        <Link
          href="/trips"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to discovery
        </Link>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">
              Host studio
            </p>
            <h1 className="mt-2 max-w-3xl text-4xl leading-[1.02] tracking-tight text-ink sm:text-5xl">
              Plan a trip that pays for itself.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-base">
              Build an itemised plan with transparent BDT estimates, preview the
              per-person cost as you go, then publish it to the trip board. Drafts
              autosave on this device.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {aiCredits && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#101820]/10 bg-white/75 px-3 py-1.5 text-[11px] font-bold text-ink-soft">
                <Sparkles size={13} className="text-emerald-700" />
                {aiCredits.tierLabel}: {aiCredits.remaining}/{aiCredits.monthlyLimit} AI credits
              </span>
            )}
            {draftRestored && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border border-[#101820]/15 bg-white/75 px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:bg-white"
              >
                Start fresh
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white"
              aria-label="Dismiss error"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_370px] lg:items-start">
          <div className="min-w-0">
            {/* Step rail */}
            <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { n: 1, label: "Basics" },
                { n: 2, label: "Plan & costs" },
                { n: 3, label: "Review" },
              ].map((item, index) => {
                const active = step === item.n;
                const done = step > item.n;
                return (
                  <button
                    key={item.n}
                    type="button"
                    onClick={() => jumpTo(item.n)}
                    className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? "border-[#101820] bg-[#101820] text-white"
                        : done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-[#101820]/10 bg-white/70 text-ink-soft hover:border-[#101820]/25"
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${
                        active
                          ? "bg-[#cfe0ea] text-[#173d68]"
                          : done
                            ? "bg-emerald-200 text-emerald-950"
                            : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {done ? <Check size={11} /> : index + 1}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="tilt-card card-paper rounded-[28px] border border-[#101820]/10 bg-white/90 p-5 shadow-[0_24px_70px_-45px_rgba(12,24,18,0.45)] backdrop-blur sm:p-7">
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-black tracking-tight text-ink">
                      The basics
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      What is the trip called, where is it going, and when?
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="trip-title" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                      Trip title *
                    </label>
                    <input
                      id="trip-title"
                      type="text"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="e.g. Bandarban Boga Lake & Keokradong Trek"
                      className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="trip-destination" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                      Destinations (comma-separated) *
                    </label>
                    <input
                      id="trip-destination"
                      type="text"
                      value={destination}
                      onChange={(event) => setDestination(event.target.value)}
                      placeholder="e.g. Ruma, Boga Lake, Keokradong"
                      className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="start-date" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Start date *
                      </label>
                      <input
                        id="start-date"
                        type="date"
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="end-date" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        End date *
                      </label>
                      <input
                        id="end-date"
                        type="date"
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      />
                    </div>
                  </div>

                  {invalidDates && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      The end date is before the start date.
                    </p>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="max-members" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Max travellers
                      </label>
                      <input
                        id="max-members"
                        type="number"
                        min="2"
                        value={maxMembers}
                        onChange={(event) => setMaxMembers(event.target.value)}
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      />
                      <p className="text-[11px] text-ink-soft">
                        Include you. Leave blank for no limit.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="gender-preference" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Group preference
                      </label>
                      <select
                        id="gender-preference"
                        value={genderPreference}
                        onChange={(event) =>
                          setGenderPreference(event.target.value as "mixed" | "women_only" | "men_only")
                        }
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      >
                        <option value="mixed">Mixed group</option>
                        <option value="women_only">Women-only</option>
                        <option value="men_only">Men-only</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="join-deadline" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Join deadline <span className="normal-case tracking-normal">(optional)</span>
                      </label>
                      <input
                        id="join-deadline"
                        type="datetime-local"
                        value={joinDeadline}
                        onChange={(event) => setJoinDeadline(event.target.value)}
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="ack-hours" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                        Payment ack window (hours)
                      </label>
                      <input
                        id="ack-hours"
                        type="number"
                        min="12"
                        value={ackHours}
                        onChange={(event) => setAckHours(event.target.value)}
                        className="w-full rounded-2xl border border-[#101820]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#2b6f9e] focus:ring-4 focus:ring-[#cfe0ea]/40"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t border-[#101820]/10 pt-5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={goNext}
                      className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-[#101820] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#1f2937]"
                    >
                      Continue to plan <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-lg font-black tracking-tight text-ink">
                        Plan & costs
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                        Add the pieces of the trip. The live card updates every time
                        you type.
                      </p>
                    </div>
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#cfe0ea]/60 px-3 py-1.5 text-[11px] font-bold text-[#101820]">
                      <Wallet size={14} /> {formatCurrency(total)} estimate
                    </span>
                  </div>

                  <div className="rounded-[22px] border border-emerald-200/80 bg-emerald-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                        <Sparkles size={14} /> AI itinerary assistant
                      </span>
                      {aiCredits && (
                        <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-900">
                          {aiCredits.tierLabel}: {aiCredits.remaining}/{aiCredits.monthlyLimit} left
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={aiPrompt}
                        onChange={(event) => setAiPrompt(event.target.value)}
                        placeholder="e.g. Budget 3-day Sajek trip from Dhaka with Chander Gari & a hilltop resort"
                        className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-xs outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                      <button
                        type="button"
                        onClick={handleGenerateAiPlan}
                        disabled={aiLoading || (aiCredits?.remaining === 0)}
                        className="btn-shine inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#101820] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1f2937] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {aiLoading ? (
                          <>
                            <Loader2 size={14} className="animate-spin" /> Planning…
                          </>
                        ) : (
                          <>
                            <Sparkles size={14} /> Generate draft
                          </>
                        )}
                      </button>
                    </div>
                    {aiSummary && (
                      <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-[11px] leading-relaxed text-emerald-950">
                        {aiSummary}
                      </p>
                    )}
                    {aiCredits?.remaining === 0 && (
                      <p className="mt-2 text-[11px] font-semibold text-amber-900">
                        You have used all monthly AI credits on {aiCredits.tierLabel}. Edit items manually below or upgrade to Plus/Pro.
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-[0.14em] text-ink-soft">
                          Line items
                        </h3>
                        <p className="mt-0.5 text-[11px] text-ink-soft">
                          {validItems.length} priced · {incompleteItems.length} need attention
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addItem}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#101820]/15 bg-white px-3 py-1.5 text-[11px] font-bold text-ink transition hover:border-[#101820]/30 hover:bg-white"
                      >
                        <Plus size={13} /> Add item
                      </button>
                    </div>

                    {items.map((item, index) => {
                      const meta = CATEGORY_META[item.category];
                      return (
                        <div
                          key={index}
                          className="rounded-2xl border border-[#101820]/10 bg-white p-3 shadow-[0_12px_30px_-28px_rgba(12,24,18,0.6)]"
                        >
                          <div className="flex items-start gap-2">
                            <div className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${meta.className}`}>
                              {item.category === "transport" && <Bus size={15} />}
                              {item.category === "accommodation" && <BedDouble size={15} />}
                              {item.category === "food" && <UtensilsCrossed size={15} />}
                              {item.category === "activity" && <Tent size={15} />}
                              {item.category === "other" && <MoreHorizontal size={15} />}
                            </div>
                            <div className="min-w-0 flex-1 space-y-2">
                              <input
                                type="text"
                                value={item.title}
                                onChange={(event) => updateItem(index, { title: event.target.value })}
                                placeholder="Item title"
                                className="w-full rounded-xl border border-[#101820]/15 bg-cream/60 px-3 py-2 text-xs font-semibold text-ink outline-none transition focus:border-[#2b6f9e] focus:bg-white focus:ring-4 focus:ring-[#cfe0ea]/30"
                              />
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                <select
                                  value={item.category}
                                  onChange={(event) =>
                                    updateItem(index, {
                                      category: event.target.value as Category,
                                    })
                                  }
                                  aria-label="Category"
                                  className="rounded-xl border border-[#101820]/15 bg-white px-2 py-2 text-[11px] outline-none transition focus:border-[#2b6f9e]"
                                >
                                  {CATEGORY_OPTIONS.map((category) => (
                                    <option key={category} value={category}>
                                      {CATEGORY_META[category].label}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={item.dayNumber}
                                  onChange={(event) =>
                                    updateItem(index, { dayNumber: event.target.value })
                                  }
                                  aria-label="Day"
                                  className="rounded-xl border border-[#101820]/15 bg-white px-2 py-2 text-[11px] outline-none transition focus:border-[#2b6f9e]"
                                >
                                  {dayOptions.map((day) => (
                                    <option key={day} value={day}>
                                      Day {day}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.estimatedTotal}
                                  onChange={(event) =>
                                    updateItem(index, { estimatedTotal: event.target.value })
                                  }
                                  placeholder="৳ Total"
                                  aria-label="Estimated total"
                                  className="rounded-xl border border-[#101820]/15 bg-white px-2 py-2 text-[11px] outline-none transition focus:border-[#2b6f9e]"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem(index)}
                                  className="grid place-items-center rounded-xl border border-[#101820]/10 bg-white text-stone-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                  aria-label="Remove item"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                              {(item.confidence || item.rangeMin !== undefined || item.note) && (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] leading-relaxed text-ink-soft">
                                  <span className="min-w-0 flex-1">
                                    {item.confidence && (
                                      <strong className="mr-1.5 uppercase tracking-[0.08em] text-ink">
                                        {item.confidence} confidence
                                      </strong>
                                    )}
                                    {item.rangeMin !== undefined && item.rangeMax !== undefined && (
                                      <span className="mr-1.5">
                                        Range {formatCurrency(item.rangeMin)}–{formatCurrency(item.rangeMax)} ·
                                      </span>
                                    )}
                                    {item.note}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItem(index, {
                                        flaggedOutdated: !item.flaggedOutdated,
                                      })
                                    }
                                    className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
                                      item.flaggedOutdated
                                        ? "text-amber-800"
                                        : "text-stone-500 hover:text-amber-800"
                                    }`}
                                  >
                                    <Flag size={11} />
                                    {item.flaggedOutdated ? "Flagged outdated" : "Flag outdated price"}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={addItem}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#101820]/20 bg-white/50 px-4 py-3 text-xs font-bold text-ink-soft transition hover:border-[#2b6f9e]/40 hover:bg-white hover:text-ink"
                    >
                      <Plus size={15} /> Add another line item
                    </button>
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t border-[#101820]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={goBack}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-[#101820]/15 bg-white px-4 py-3 text-xs font-bold text-ink transition hover:bg-white"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-[#101820] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#1f2937]"
                    >
                      Review trip <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-black tracking-tight text-ink">
                      Review & publish
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      Check the plan, then publish it to the board. You can publish
                      later from the trip page if you prefer.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#101820]/10 bg-cream/60 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                        Trip
                      </p>
                      <p className="mt-1 text-sm font-black text-ink">
                        {title.trim() || "Untitled trip"}
                      </p>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-ink-soft">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-emerald-700" />
                        {destination.trim() || "No destination"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#101820]/10 bg-cream/60 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                        Dates & group
                      </p>
                      <p className="mt-1 text-sm font-black text-ink">
                        {days ? `${days} day${days === 1 ? "" : "s"}` : "Dates not set"}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        Max {maxMembers || "no limit"} ·{" "}
                        {genderPreference === "mixed"
                          ? "Mixed"
                          : genderPreference === "women_only"
                            ? "Women-only"
                            : "Men-only"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#101820]/10 bg-cream/60 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                        Cost
                      </p>
                      <p className="mt-1 text-sm font-black text-ink">{formatCurrency(total)}</p>
                      <p className="mt-1 text-xs text-ink-soft">
                        {perPerson ? `${formatCurrency(perPerson)} per person` : "Per-person estimate"} at{" "}
                        {maxMembers || "no limit"} max
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#101820]/10 bg-cream/60 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                        Deadlines
                      </p>
                      <p className="mt-1 text-sm font-black text-ink">
                        {joinDeadline
                          ? new Date(joinDeadline).toLocaleString("en-BD", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : "No join deadline"}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        Payment ack within {ackHours || 48} hours
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#101820]/10 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xs font-black uppercase tracking-[0.14em] text-ink-soft">
                        Line items ({validItems.length})
                      </h3>
                      <span className="text-[11px] font-bold text-ink-soft">
                        {formatCurrency(total)}
                      </span>
                    </div>
                    <ul className="mt-3 divide-y divide-[#101820]/10">
                      {validItems.map((item, index) => (
                        <li key={index} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                          <span className="min-w-0">
                            <span className="font-bold text-ink">{item.title}</span>
                            <span className="ml-2 text-ink-soft">
                              Day {item.dayNumber || "—"} · {CATEGORY_META[item.category].label}
                            </span>
                          </span>
                          <span className="shrink-0 font-bold text-ink">
                            {formatCurrency(Number(item.estimatedTotal) || 0)}
                          </span>
                        </li>
                      ))}
                      {validItems.length === 0 && (
                        <li className="py-4 text-center text-xs text-ink-soft">
                          No priced items yet.
                        </li>
                      )}
                    </ul>
                  </div>

                  <div className="flex flex-col gap-2 rounded-2xl bg-[#101820] p-4 text-white">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-white/70">Publish summary</span>
                      <span className="font-black">
                        {perPerson ? `${formatCurrency(perPerson)}/person` : "Per-person TBD"}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-white/60">
                      {canPublish
                        ? "Publishing makes this trip visible on the discovery board and opens join requests."
                        : "Add a title, dates, and at least one priced item to publish."}
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => handleSubmit(true)}
                        disabled={submitting || !canPublish}
                        className="btn-shine inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#cfe0ea] px-5 py-3 text-xs font-black text-[#173d68] transition hover:bg-[#b9d9e8] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submitting ? "Publishing…" : "Publish trip"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSubmit(false)}
                        disabled={submitting}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10 disabled:opacity-60"
                      >
                        Save as draft
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t border-[#101820]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={goBack}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-[#101820]/15 bg-white px-4 py-3 text-xs font-bold text-ink transition hover:bg-white"
                    >
                      <ArrowLeft size={14} /> Back to plan
                    </button>
                    <Link
                      href="/trips"
                      className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-bold text-ink-soft transition hover:text-ink"
                    >
                      Cancel and browse
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Live preview */}
          <aside className="lg:sticky lg:top-24">
            <div className="tilt-card overflow-hidden rounded-[28px] bg-[#101820] p-5 text-white shadow-[0_30px_80px_-40px_rgba(12,24,18,0.7)] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#cfe0ea]/80">
                  <Wallet size={14} /> Live budget
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/70">
                  {submitting ? "Saving…" : "Draft"}
                </span>
              </div>

              <h2 className="mt-4 line-clamp-2 text-xl font-black leading-tight">
                {title.trim() || "Untitled trip"}
              </h2>
              <p className="mt-1 flex items-start gap-1.5 text-xs text-white/60">
                <MapPin size={13} className="mt-0.5 shrink-0 text-[#cfe0ea]" />
                {destination.trim() || "Add destinations to see them here"}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/45">Days</p>
                  <p className="mt-1 text-sm font-black">{days || "—"}</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/45">Max</p>
                  <p className="mt-1 text-sm font-black">{maxMembers || "—"}</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/45">Items</p>
                  <p className="mt-1 text-sm font-black">{validItems.length}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/60">Plan estimate</span>
                  <span className="font-black">{formatCurrency(total)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/60">Per person at max</span>
                  <span className="font-black text-[#cfe0ea]">
                    {perPerson ? formatCurrency(perPerson) : "—"}
                  </span>
                </div>
              </div>

              <div className="mt-4 max-h-64 overflow-auto rounded-2xl bg-white/5 p-3">
                {itemsWithClampedDays.length === 0 ? (
                  <p className="text-center text-[11px] leading-relaxed text-white/50">
                    No line items yet. Add transport, stay, food, or an activity.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {itemsWithClampedDays.map((item, index) => (
                      <li key={index} className="flex items-start justify-between gap-2 text-[11px]">
                        <span className="min-w-0 text-white/75">
                          {item.title.trim() || "Untitled item"}
                          <span className="block text-[9px] uppercase tracking-[0.1em] text-white/35">
                            Day {item.dayNumber || "—"} · {CATEGORY_META[item.category].label}
                          </span>
                        </span>
                        <span className="shrink-0 font-bold text-white">
                          {formatCurrency(Number(item.estimatedTotal) || 0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 grid gap-2">
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  disabled={submitting || !canPublish}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#cfe0ea] px-4 py-3 text-xs font-black text-[#173d68] transition hover:bg-[#b9d9e8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Publishing…" : "Publish trip"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/10 disabled:opacity-60"
                >
                  Save as draft
                </button>
              </div>
              <p className="mt-3 text-center text-[9px] leading-relaxed text-white/35">
                Estimates only. Final costs follow the live ledger after the roster locks.
              </p>
            </div>
          </aside>
        </div>

        {/* Mobile bottom bar */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#101820]/10 bg-[#eef2f6]/95 px-3 py-2.5 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                Estimate
              </p>
              <p className="text-sm font-black text-ink">{formatCurrency(total)}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                className="rounded-full border border-[#101820]/15 bg-white px-3 py-2 text-[10px] font-bold text-ink"
              >
                Draft
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                disabled={submitting || !canPublish}
                className="btn-shine rounded-full bg-[#101820] px-4 py-2 text-[10px] font-bold text-white hover:bg-[#1f2937] disabled:opacity-50"
              >
                {submitting ? "Working…" : "Publish"}
              </button>
            </div>
          </div>
        </div>
        <div className="h-20 lg:hidden" aria-hidden="true" />
      </div>
    </div>
  );
}

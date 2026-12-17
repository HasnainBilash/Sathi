"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, Sparkles, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  initialDestination?: string;
  initialGroupSize?: number;
  editable?: boolean;
};

export default function CostSplitCalculator({
  initialDestination = "Sajek Valley",
  initialGroupSize = 3,
  editable = true,
}: Props) {
  const [groupSize, setGroupSize] = useState(Math.max(1, initialGroupSize));
  const [total, setTotal] = useState(12000);

  const safeTotal = Math.max(0, Number.isFinite(total) ? Math.round(total) : 0);
  const base = Math.floor(safeTotal / groupSize);
  const remainder = safeTotal % groupSize;

  const shares = Array.from({ length: groupSize }, (_, index) => ({
    name: index === 0 ? "You" : `Traveler ${index + 1}`,
    amount: base + (index < remainder ? 1 : 0),
  }));

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            <Sparkles size={12} /> See the math
          </div>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
            What would this trip cost per person?
          </h2>
          <p className="mt-1 max-w-xl text-xs text-stone-500">
            A live preview of Sathi&apos;s deterministic split. The same rounding rule
            is used in every trip plan.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-stone-500">Destination</p>
            <p className="text-xs font-bold text-stone-900">{initialDestination}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Total estimated cost (৳)
          </span>
          <input
            type="number"
            min="0"
            step="100"
            value={safeTotal}
            onChange={(e) => setTotal(Number(e.target.value))}
            disabled={!editable}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-bold text-stone-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15 disabled:opacity-70"
          />
        </label>

        <div className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Travelers
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGroupSize((size) => Math.max(1, size - 1))}
              disabled={!editable || groupSize <= 1}
              aria-label="Remove traveler"
              className="grid h-10 w-10 place-items-center rounded-xl border border-stone-200 text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus size={15} />
            </button>
            <span className="w-8 text-center text-sm font-black text-stone-900">{groupSize}</span>
            <button
              type="button"
              onClick={() => setGroupSize((size) => Math.min(12, size + 1))}
              disabled={!editable || groupSize >= 12}
              aria-label="Add traveler"
              className="grid h-10 w-10 place-items-center rounded-xl border border-stone-200 text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-center sm:min-w-[9rem]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Per person</p>
          <p className="text-2xl font-black text-emerald-950">৳{base.toLocaleString()}</p>
          <p className="text-[10px] text-emerald-800">
            {remainder === 0 ? "even split" : `${remainder} odd Taka${remainder === 1 ? "" : "s"} left`}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shares.map((share, index) => (
          <div
            key={`${share.name}-${index}`}
            className={cn(
              "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
              index < remainder
                ? "border-emerald-300 bg-emerald-50"
                : "border-stone-200 bg-stone-50/60"
            )}
          >
            <span className="truncate font-semibold text-stone-700">{share.name}</span>
            <span className="font-black text-stone-900">৳{share.amount.toLocaleString()}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-stone-50 px-4 py-3 text-[11px] leading-relaxed text-stone-600 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-start gap-2">
          <Info size={14} className="mt-0.5 shrink-0 text-stone-400" />
          {remainder === 0
            ? "The total divides evenly. No rounding note needed."
            : `The first ${remainder} member(s) in join order pay ৳1 more. The app shows this note on the trip.`}
        </span>
        <Link
          href="/trips/new"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-[11px] font-bold text-white transition hover:bg-stone-800"
        >
          Plan a trip
          <Sparkles size={12} />
        </Link>
      </div>
    </section>
  );
}

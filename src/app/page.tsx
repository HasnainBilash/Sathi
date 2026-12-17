import Link from "next/link";
import {
  ShieldCheck,
  ArrowRight,
  Compass,
  MapPin,
  Calendar,
  Users,
  Lock,
  Sparkles,
  ScrollText,
  BadgeCheck,
} from "lucide-react";
import CostSplitCalculator from "@/components/CostSplitCalculator";

const DESTINATIONS = [
  {
    name: "Sajek Valley",
    tagline: "Clouds & Hill Tracts",
    image:
      "https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Cox's Bazar",
    tagline: "Long Beach & Marine Drive",
    image:
      "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Srimangal",
    tagline: "Tea Gardens & Rain Forest",
    image:
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Bandarban",
    tagline: "Keokradong & Boga Lake",
    image:
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
  },
];

export default function HomePage() {
  return (
    <div className="bg-transparent pb-20">
      {/* Hero */}
      <section className="relative mx-auto max-w-6xl overflow-hidden px-4 pb-16 pt-12 sm:px-6 lg:pt-20">
        <div className="pointer-events-none absolute -left-16 top-24 h-56 w-56 rounded-full bg-[#cfe0ea]/40 blur-3xl float-orb" />
        <div className="pointer-events-none absolute -right-20 top-40 h-64 w-64 rounded-full bg-[#2f7f9f]/10 blur-3xl float-orb-alt" />
        <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
              <ShieldCheck size={14} />
              Manual ID review · Group travel in Bangladesh
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-stone-900 sm:text-5xl lg:text-[3.6rem]">
              Never pay the single
              <span className="text-emerald-800"> supplement again.</span>
            </h1>

            <p className="mx-auto max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg lg:mx-0">
              Find vetted travel companions for Sajek, Cox&apos;s Bazar, Srimangal, and
              Bandarban. Share rooms and private transport, see every Taka split before
              you commit, and travel without the guessing.
            </p>

            <div className="flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
              <Link
                href="/trips"
                className="btn-shine inline-flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-stone-800 sm:w-auto"
              >
                Explore open trips
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/trips/new"
                className="btn-shine inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-6 py-3.5 text-sm font-bold text-stone-800 transition hover:bg-stone-50 sm:w-auto"
              >
                <Compass size={16} className="text-emerald-800" />
                Post a trip
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-stone-200 pt-6 text-left sm:grid-cols-3 lg:max-w-xl">
              <div>
                <p className="text-sm font-bold text-stone-900">See the math</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                  Every split shows the per-person amount and any odd-Taka rounding.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-stone-900">ID-reviewed</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                  Hosts manually review ID documents before a member joins.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-stone-900">Host-approved</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                  Every join request is reviewed before the roster locks.
                </p>
              </div>
            </div>
          </div>

          {/* Hero visual: a real trip card */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-[#cfe0ea]/60 via-[#e2e8f0]/50 to-[#f8fafc] blur-2xl float-orb" />
            <div className="tilt-card card-paper relative rounded-3xl border border-stone-200 bg-white p-4 shadow-xl">
              <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 p-5 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
                      Forming trip
                    </p>
                    <h2 className="mt-1 text-xl font-extrabold leading-tight">
                      Sajek Valley & Konglak Hill
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-50">
                      <MapPin size={13} /> Khagrachari → Sajek Valley
                    </p>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold backdrop-blur">
                    5 / 8 spots
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="text-[10px] font-medium text-emerald-100">Estimated per person</p>
                    <p className="text-2xl font-black">৳2,400</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-medium text-emerald-100">Split 8 ways</p>
                    <p className="text-xs font-bold">with rounding shown</p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-black/15 p-3 backdrop-blur">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-50">
                    <span>Chander Gari · ৳9,500</span>
                    <span>৳1,188 / person</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
                    <div className="h-full w-4/5 rounded-full bg-amber-300" />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center -space-x-2">
                    {["TA", "NJ", "FI", "SK", "+3"].map((initials, i) => (
                      <span
                        key={initials}
                        className={`grid h-8 w-8 place-items-center rounded-full border-2 border-white text-[10px] font-bold ${
                          [
                            "bg-emerald-300 text-emerald-950",
                            "bg-teal-300 text-teal-950",
                            "bg-amber-200 text-amber-950",
                            "bg-stone-300 text-stone-900",
                            "bg-white/20 text-white",
                          ][i]
                        }`}
                      >
                        {initials}
                      </span>
                    ))}
                  </div>
                  <p className="flex items-center gap-1 text-[10px] font-medium text-emerald-50">
                    <BadgeCheck size={14} /> Host ID reviewed
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2 text-[11px] text-stone-600">
                  <Calendar size={14} className="text-stone-400" />
                  Dec 22 – 24, 2026
                </div>
                <p className="flex items-center gap-1 text-[11px] font-semibold text-stone-700">
                  <Users size={14} className="text-stone-400" />
                  Hosted by Tanvir Ahmed
                </p>
              </div>
            </div>

            <div className="absolute -bottom-4 -left-2 rounded-2xl border border-stone-200 bg-white px-3 py-2 text-[11px] shadow-sm sm:-left-4">
              <p className="font-bold text-stone-900">Rounding is visible</p>
              <p className="text-stone-500">৳1,286 / ৳1,285 by join order</p>
            </div>
            <div className="absolute -right-2 top-10 rounded-2xl bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white shadow-sm sm:-right-3">
              <Sparkles size={13} className="mb-0.5" /> Verified hosts
            </div>
          </div>
        </div>
      </section>

      {/* Cost calculator */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6">
        <CostSplitCalculator
          initialDestination="Sajek Valley"
          initialGroupSize={3}
          editable
        />
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">
            Simple 4-step process
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
            From browse to settled ledger
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-stone-500">
            A clear path from account verification to a closed trip — no hidden steps.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "1",
              title: "Verify your ID",
              body: "Submit a government ID and selfie for manual review. Unverified travelers can browse, but cannot post or join.",
            },
            {
              step: "2",
              title: "Post or browse",
              body: "Hosts set destination, dates, budget, group cap, and gender preference. Guests filter and request to join.",
            },
            {
              step: "3",
              title: "Plan & vote",
              body: "Line items are versioned. Members vote share or individual, propose add-ons, and comment before the roster locks.",
            },
            {
              step: "4",
              title: "Pay & settle",
              body: "Expenses get acknowledgments or disputes. At completion, a minimum-transfer plan closes the loop.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="tilt-card card-paper group rounded-3xl border border-stone-200 bg-white p-5 shadow-xs transition hover:border-emerald-300"
            >
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-sm font-extrabold text-emerald-800">
                {item.step}
              </div>
              <h3 className="mt-4 text-base font-bold text-stone-900">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Destinations */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">
              Popular routes
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
              Start with a place
            </h2>
          </div>
          <Link
            href="/trips"
            className="hidden shrink-0 items-center gap-1 text-xs font-bold text-stone-900 hover:text-emerald-800 sm:inline-flex"
          >
            All trips
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DESTINATIONS.map((destination) => (
            <Link
              key={destination.name}
              href={`/trips?destination=${encodeURIComponent(destination.name)}`}
              className="tilt-card card-paper group overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs"
            >
              <div className="relative h-44 overflow-hidden">
                <img
                  src={destination.image}
                  alt={destination.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h3 className="text-base font-bold leading-tight">{destination.name}</h3>
                  <p className="mt-0.5 text-[11px] text-stone-200">{destination.tagline}</p>
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 text-[11px] font-semibold text-stone-600">
                <span>Verified hosts</span>
                <span className="text-emerald-800 transition group-hover:translate-x-0.5">
                  Explore →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trust / ledger */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="overflow-hidden rounded-3xl bg-stone-900 p-6 text-white sm:p-12">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                <ScrollText size={15} /> Trust & safety
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Engineered for the money conversations
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-stone-300">
                Addresses, receipts, and meeting points stay private until the host
                accepts you. Then every payment, dispute, and settlement is recorded
                on an append-only timeline — no memory holes, no argument about who
                paid what.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/verify"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-bold text-stone-900 transition hover:bg-stone-100"
                >
                  <ShieldCheck size={16} />
                  Verify your NID
                </Link>
                <Link
                  href="/trips"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  Browse trips
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: <Lock size={18} />,
                  title: "Private until accepted",
                  body: "Exact hotel and meeting details stay hidden until you are on the roster.",
                },
                {
                  icon: <ScrollText size={18} />,
                  title: "Immutable ledger",
                  body: "Every acknowledgment, dispute, escalation, and settlement is timestamped.",
                },
                {
                  icon: <BadgeCheck size={18} />,
                  title: "Conflict escalation",
                  body: "A host who is paid or disputing cannot self-resolve; admins step in.",
                },
                {
                  icon: <Sparkles size={18} />,
                  title: "Clear rounding",
                  body: "Odd Takas go to earliest-joined members, and the note stays visible.",
                },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                    {item.icon}
                  </div>
                  <h3 className="mt-3 text-sm font-bold">{item.title}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-stone-300">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-emerald-200 bg-emerald-50 px-6 py-8 sm:flex-row sm:px-10">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-800 text-white">
              <ShieldCheck size={22} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                Ready for a trip with no money surprises?
              </h2>
              <p className="text-xs text-stone-600">
                Create an account, verify your ID, and start browsing open trips.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/register"
              className="btn-shine rounded-xl bg-emerald-700 px-5 py-3 text-xs font-bold text-white transition hover:bg-emerald-800"
            >
              Create account
            </Link>
            <Link
              href="/login"
              className="btn-shine rounded-xl border border-emerald-300 bg-white px-5 py-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

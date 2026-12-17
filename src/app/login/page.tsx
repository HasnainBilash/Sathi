"use client";

import { useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, LogIn, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import Logo from "@/components/Logo";

type DemoAccount = {
  name: string;
  email: string;
  password: string;
  role: string;
  note: string;
};

const DEMO_ACCOUNTS: DemoAccount[] = [
  { name: "Tanvir Ahmed", email: "tanvir@sathi.travel", password: "sathi123", role: "Host · Free", note: "Hosted trips & admin-like host controls" },
  { name: "Nusrat Jahan", email: "nusrat@sathi.travel", password: "sathi123", role: "Traveler · Plus", note: "Joined trips + ledger access" },
  { name: "Farhana Islam", email: "farhana@sathi.travel", password: "sathi123", role: "Traveler · Free", note: "Join requests & add proposals" },
  { name: "Sadia Islam", email: "sadia@sathi.travel", password: "sathi123", role: "Traveler · Plus", note: "Ratings & group member" },
  { name: "Ayesha Khan", email: "ayesha@sathi.travel", password: "sathi123", role: "Host · Free", note: "Women-only trip host" },
  { name: "Rakib Hasan", email: "rakib@sathi.travel", password: "sathi123", role: "Unverified", note: "Browse-only preview mode" },
  { name: "Karim Uddin", email: "karim@sathi.travel", password: "sathi123", role: "Pending KYC", note: "Admin review queue" },
  { name: "Sathi Admin", email: "admin@sathi.travel", password: "admin123", role: "Admin", note: "KYC, disputes & reports" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (nextEmail: string, nextPassword: string) => {
    setError("");
    setLoading(true);
    try {
      // Switching demo accounts must clear the previous session first.
      await signOut({ redirect: false });
      const result = await signIn("credentials", {
        email: nextEmail,
        password: nextPassword,
        redirect: false,
      });
      if (result?.error) {
        setError("Invalid email or password. Check the demo credentials below.");
      } else {
        router.push("/trips");
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    submit(email, password);
  };

  return (
    <div className="min-h-[85vh] bg-transparent px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Brand panel */}
          <section className="hidden overflow-hidden rounded-3xl bg-stone-900 p-8 text-white sm:p-10 lg:block">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              <ShieldCheck size={14} />
              Manual ID review · Bangladesh
            </div>
            <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight">
              Travel with people you can
              <span className="text-emerald-400"> verify.</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-300">
              Sathi connects travelers on published trips, keeps every cost split
              transparent, and gives hosts a real reason to approve the right companions.
            </p>
            <ul className="mt-7 space-y-3 text-sm">
              {[
                "ID-reviewed members and host-approved join requests",
                "Deterministic Taka splits with visible rounding",
                "An append-only ledger for payments, disputes, and settlement",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-stone-300">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-300">
                    <Sparkles size={12} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex -space-x-2">
                {["TA", "NJ", "FI", "SK"].map((initials, i) => (
                  <span
                    key={initials}
                    className={`grid h-8 w-8 place-items-center rounded-full border border-stone-900 text-[10px] font-bold ${
                      ["bg-emerald-700", "bg-teal-700", "bg-stone-600", "bg-emerald-600"][i]
                    }`}
                  >
                    {initials}
                  </span>
                ))}
              </div>
              <p className="text-xs text-stone-300">
                <span className="font-bold text-white">1,200+</span> travelers and hosts
                onboard in the demo community
              </p>
            </div>
          </section>

          {/* Sign in card */}
          <section className="tilt-card card-paper rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-5">
              <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Sign in to view trips, manage your plans, and open the ledger.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-600">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-600">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    required
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 pr-12 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 transition hover:text-stone-700"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-shine flex w-full items-center justify-center gap-2 rounded-xl bg-[#2b6f9e] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#1f5880] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <>
                    <LogIn size={17} />
                    Sign in
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-stone-500">
              New to Sathi?{" "}
              <Link href="/register" className="font-bold text-emerald-800 hover:underline">
                Create an account
              </Link>
            </p>

            {/* Demo accounts */}
            <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-4">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-emerald-800" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Demo accounts
                </h3>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                Seed accounts for presentations. Click one to fill and sign in.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => submit(account.email, account.password)}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-left transition hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-50"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-900">
                      {account.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-stone-900">
                        {account.name}
                      </span>
                      <span className="block truncate text-[10px] text-stone-500">
                        {account.role}
                      </span>
                    </span>
                    <UserRound size={14} className="shrink-0 text-stone-300" />
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-stone-400">
                Most passwords: sathi123 · Admin: admin123
              </p>
            </div>
          </section>
        </div>

        <p className="mt-6 text-center text-[11px] text-stone-400">
          Demo credentials belong to the seeded database. Do not reuse them in production.
        </p>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState } from "react";
import {
  MapPin,
  Menu,
  X,
  LogOut,
  Compass,
  ShieldCheck,
  Search,
  PlusCircle,
} from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import Logo from "@/components/Logo";

export default function Navbar() {
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const kycLabel =
    session?.user?.kycStatus === "verified"
      ? "ID Reviewed"
      : session?.user?.kycStatus === "pending"
        ? "KYC Pending"
        : "Verify ID";

  return (
    <nav className="sticky top-0 z-50 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <Logo />

          {/* Real destination search */}
          <form
            action="/trips"
            method="get"
            className="hidden items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 transition focus-within:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15 lg:flex"
          >
            <Search size={14} className="text-stone-400" />
            <input
              type="search"
              name="destination"
              placeholder="Search destinations or trips..."
              className="w-56 bg-transparent text-sm text-stone-800 outline-none placeholder:text-stone-400"
            />
            <button
              type="submit"
              aria-label="Search trips"
              className="grid h-7 w-7 place-items-center rounded-full bg-stone-900 text-white transition hover:bg-stone-800"
            >
              <MapPin size={13} />
            </button>
          </form>

          {/* Desktop primary nav */}
          <div className="hidden items-center gap-1 md:flex">
            <Link
              href="/trips"
              className="rounded-full px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
            >
              Explore
            </Link>
            {session && (
              <Link
                href="/my-trips"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
              >
                <Compass size={14} className="text-emerald-800" />
                My trips
              </Link>
            )}
            {session?.user?.role === "admin" && (
              <Link
                href="/admin/kyc"
                className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
              >
                Admin
              </Link>
            )}
            {session ? (
              <>
                <Link
                  href="/verify"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                >
                  <ShieldCheck size={14} />
                  {kycLabel}
                </Link>
                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 rounded-full border border-stone-200 py-1 pl-1 pr-2.5 transition hover:border-stone-300 hover:shadow-xs"
                >
                  <UserAvatar
                    name={session.user?.name || "Traveler"}
                    size="sm"
                    showBadge={false}
                  />
                  <span className="text-xs font-bold text-stone-800">
                    {session.user?.name?.split(" ")[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 text-stone-400 transition hover:text-rose-600"
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-800"
                >
                  <PlusCircle size={14} />
                  Join Sathi
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="rounded-xl p-2 text-stone-700 transition hover:bg-stone-100 md:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="space-y-1 border-t border-stone-100 bg-white py-3 md:hidden">
            <form action="/trips" method="get" className="flex items-center gap-2 px-2 pb-2">
              <Search size={15} className="text-stone-400" />
              <input
                type="search"
                name="destination"
                placeholder="Search destinations or trips..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-stone-400"
              />
            </form>
            {[
              { href: "/trips", label: "Explore trips" },
              { href: "/trips/new", label: "Post a trip" },
              ...(session ? [{ href: "/my-trips", label: "My trips" }] : []),
              ...(session ? [{ href: "/profile", label: "My profile" }] : []),
              { href: "/verify", label: "Verify ID" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-50"
              >
                {item.label}
              </Link>
            ))}
            {session?.user?.role === "admin" && (
              <Link
                href="/admin/kyc"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-50"
              >
                Admin queue
              </Link>
            )}
            {session ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut({ callbackUrl: "/" });
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut size={16} />
                Sign out
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-stone-100 px-4 py-2.5 text-center text-xs font-bold text-stone-800"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-stone-900 px-4 py-2.5 text-center text-xs font-bold text-white"
                >
                  Join Sathi
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  Sparkles,
} from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import Logo from "@/components/Logo";

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const kycLabel =
    session?.user?.kycStatus === "verified"
      ? "ID Reviewed"
      : session?.user?.kycStatus === "pending"
        ? "KYC Pending"
        : "Verify ID";

  const isActive = (href: string) =>
    href === "/trips"
      ? pathname === "/trips"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="sticky top-0 z-50 border-b border-[#14201a]/10 bg-[#f6f3ec]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-[72px] items-center justify-between gap-3">
          <Logo />

          {/* Destination search */}
          <form
            action="/trips"
            method="get"
            className="hidden items-center gap-2 rounded-full border border-[#14201a]/10 bg-white/75 px-3 py-2 transition focus-within:border-[#1d4b35]/50 focus:bg-white focus:ring-4 focus:ring-[#d8f3a1]/40 lg:flex"
          >
            <Search size={15} className="text-[#6b756c]" />
            <input
              type="search"
              name="destination"
              placeholder="Search destinations or trips..."
              className="w-60 bg-transparent text-sm text-[#14201a] outline-none placeholder:text-[#8a9188]"
            />
            <button
              type="submit"
              aria-label="Search trips"
              className="grid h-7 w-7 place-items-center rounded-full bg-[#14201a] text-white transition hover:bg-[#24382c]"
            >
              <MapPin size={13} />
            </button>
          </form>

          {/* Desktop primary nav */}
          <div className="hidden items-center gap-1 md:flex">
            <Link
              href="/trips"
              className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                isActive("/trips")
                  ? "bg-[#14201a] text-white"
                  : "text-[#3f4a42] hover:bg-[#14201a]/5"
              }`}
            >
              Explore
            </Link>
            {session && (
              <Link
                href="/my-trips"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${
                  isActive("/my-trips")
                    ? "bg-[#14201a] text-white"
                    : "text-[#3f4a42] hover:bg-[#14201a]/5"
                }`}
              >
                <Compass size={14} className={isActive("/my-trips") ? "text-[#d8f3a1]" : ""} />
                My trips
              </Link>
            )}
            {session?.user?.role === "admin" && (
              <Link
                href="/admin/kyc"
                className="rounded-full border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
              >
                Admin
              </Link>
            )}
            <Link
              href="/trips/new"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#1d4b35] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#143524]"
            >
              <PlusCircle size={14} />
              Post a trip
            </Link>
          </div>

          {/* Right-side account actions */}
          <div className="hidden items-center gap-1 md:flex">
            {session ? (
              <>
                <Link
                  href="/verify"
                  className={`hidden items-center gap-1.5 rounded-full px-2.5 py-2 text-[11px] font-semibold transition lg:inline-flex ${
                    session.user.kycStatus === "verified"
                      ? "text-[#1d4b35] hover:bg-[#d8f3a1]/30"
                      : "text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  <ShieldCheck size={14} />
                  {kycLabel}
                </Link>
                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 rounded-full border border-[#14201a]/10 bg-white/70 py-1 pl-1 pr-2.5 transition hover:border-[#14201a]/25 hover:shadow-sm"
                >
                  <UserAvatar
                    name={session.user?.name || "Traveler"}
                    size="sm"
                    showBadge={false}
                  />
                  <span className="max-w-24 truncate text-xs font-bold text-[#14201a]">
                    {session.user?.name?.split(" ")[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-full p-2 text-[#6b756c] transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-3 py-2 text-xs font-semibold text-[#3f4a42] transition hover:bg-[#14201a]/5"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#14201a] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#24382c]"
                >
                  <Sparkles size={14} />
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
            className="rounded-xl p-2 text-[#14201a] transition hover:bg-[#14201a]/5 md:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="space-y-1 border-t border-[#14201a]/10 bg-[#f6f3ec] py-3 md:hidden">
            <form action="/trips" method="get" className="flex items-center gap-2 px-2 pb-2">
              <Search size={15} className="text-[#6b756c]" />
              <input
                type="search"
                name="destination"
                placeholder="Search destinations or trips..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#8a9188]"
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
                className={`block rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive(item.href)
                    ? "bg-[#14201a] text-white"
                    : "text-[#1f2b24] hover:bg-[#14201a]/5"
                }`}
              >
                {item.label}
              </Link>
            ))}
            {session?.user?.role === "admin" && (
              <Link
                href="/admin/kyc"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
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
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
              >
                <LogOut size={16} />
                Sign out
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-white px-4 py-2.5 text-center text-xs font-bold text-[#14201a] shadow-sm"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-[#1d4b35] px-4 py-2.5 text-center text-xs font-bold text-white"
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

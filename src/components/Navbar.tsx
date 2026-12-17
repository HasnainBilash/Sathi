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
    <nav className="sticky top-0 z-50 border-b border-[#101820]/10 bg-[#eef2f6]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-[72px] items-center justify-between gap-3">
          <Logo />

          {/* Destination search */}
          <form
            action="/trips"
            method="get"
            className="hidden items-center gap-2 rounded-full border border-[#101820]/10 bg-white/75 px-3 py-2 transition focus-within:border-[#2b6f9e]/50 focus:bg-white focus:ring-4 focus:ring-[#cfe0ea]/40 lg:flex"
          >
            <Search size={15} className="text-[#5b6875]" />
            <input
              type="search"
              name="destination"
              placeholder="Search destinations or trips..."
              className="w-60 bg-transparent text-sm text-[#101820] outline-none placeholder:text-[#6b7785]"
            />
            <button
              type="submit"
              aria-label="Search trips"
              className="grid h-7 w-7 place-items-center rounded-full bg-[#101820] text-white transition hover:bg-[#1f2937]"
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
                  ? "bg-[#101820] text-white"
                  : "text-[#3e4a56] hover:bg-[#101820]/5"
              }`}
            >
              Explore
            </Link>
            {session && (
              <Link
                href="/my-trips"
                onMouseEnter={() => {
                  void fetch("/api/my-trips").catch(() => {});
                }}
                onFocus={() => {
                  void fetch("/api/my-trips").catch(() => {});
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${
                  isActive("/my-trips")
                    ? "bg-[#101820] text-white"
                    : "text-[#3e4a56] hover:bg-[#101820]/5"
                }`}
              >
                <Compass size={14} className={isActive("/my-trips") ? "text-[#cfe0ea]" : ""} />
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
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#2b6f9e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1f5880]"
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
                      ? "text-[#2b6f9e] hover:bg-[#cfe0ea]/30"
                      : "text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  <ShieldCheck size={14} />
                  {kycLabel}
                </Link>
                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 rounded-full border border-[#101820]/10 bg-white/70 py-1 pl-1 pr-2.5 transition hover:border-[#101820]/25 hover:shadow-sm"
                >
                  <UserAvatar
                    name={session.user?.name || "Traveler"}
                    size="sm"
                    showBadge={false}
                  />
                  <span className="max-w-24 truncate text-xs font-bold text-[#101820]">
                    {session.user?.name?.split(" ")[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-full p-2 text-[#5b6875] transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-3 py-2 text-xs font-semibold text-[#3e4a56] transition hover:bg-[#101820]/5"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="btn-shine inline-flex items-center gap-1.5 rounded-full bg-[#101820] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1f2937]"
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
            className="rounded-xl p-2 text-[#101820] transition hover:bg-[#101820]/5 md:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="space-y-1 border-t border-[#101820]/10 bg-[#eef2f6] py-3 md:hidden">
            <form action="/trips" method="get" className="flex items-center gap-2 px-2 pb-2">
              <Search size={15} className="text-[#5b6875]" />
              <input
                type="search"
                name="destination"
                placeholder="Search destinations or trips..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#6b7785]"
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
                onMouseEnter={() => {
                  if (item.href === "/my-trips") {
                    void fetch("/api/my-trips").catch(() => {});
                  }
                }}
                onFocus={() => {
                  if (item.href === "/my-trips") {
                    void fetch("/api/my-trips").catch(() => {});
                  }
                }}
                className={`block rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive(item.href)
                    ? "bg-[#101820] text-white"
                    : "text-[#1f2b33] hover:bg-[#101820]/5"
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
                  className="rounded-xl bg-white px-4 py-2.5 text-center text-xs font-bold text-[#101820] shadow-sm"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-[#2b6f9e] px-4 py-2.5 text-center text-xs font-bold text-white"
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

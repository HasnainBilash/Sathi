import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import Navbar from "@/components/Navbar";
import Link from "next/link";
import Logo from "@/components/Logo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "সাথী (Sathi) — Verified Trip Partners for Bangladesh",
  description:
    "Find trustworthy travel partners, plan trips across Bangladesh, and split accommodation and transport costs — killing the single supplement and travel risk.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#fafaf9] text-stone-900 font-sans">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="mt-16 border-t border-stone-200 bg-white py-10">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
                <div className="max-w-sm">
                  <Logo />
                  <p className="mt-3 text-xs leading-relaxed text-stone-500">
                    Verified group travel for Bangladesh. Plan together, split every
                    Taka fairly, and settle with zero drama.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-8 text-xs">
                  <div>
                    <p className="font-bold text-stone-900">Explore</p>
                    <div className="mt-2 flex flex-col gap-1.5">
                      <Link href="/trips" className="text-stone-500 transition hover:text-stone-900">
                        Trip board
                      </Link>
                      <Link href="/trips/new" className="text-stone-500 transition hover:text-stone-900">
                        Post a trip
                      </Link>
                      <Link href="/my-trips" className="text-stone-500 transition hover:text-stone-900">
                        My trips
                      </Link>
                    </div>
                  </div>
                  <div>
                    <p className="font-bold text-stone-900">Account</p>
                    <div className="mt-2 flex flex-col gap-1.5">
                      <Link href="/login" className="text-stone-500 transition hover:text-stone-900">
                        Sign in
                      </Link>
                      <Link href="/register" className="text-stone-500 transition hover:text-stone-900">
                        Create account
                      </Link>
                      <Link href="/verify" className="text-stone-500 transition hover:text-stone-900">
                        NID verification
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-stone-100 pt-5 text-[11px] text-stone-400 md:flex-row">
                <p>© 2026 সাথী Sathi — built for travelers across Bangladesh.</p>
                <p>ID documents are manually reviewed. Sathi is not a government agency.</p>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}

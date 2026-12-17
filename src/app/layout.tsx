import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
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

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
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
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream text-ink font-sans">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="mt-20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="overflow-hidden rounded-[32px] bg-[#0d2419] px-6 py-10 text-white sm:p-12">
                <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
                  <div>
                    <Logo variant="light" />
                    <p className="mt-5 max-w-md text-sm leading-relaxed text-white/65">
                      Verified group travel for Bangladesh. Plan together, split every
                      Taka fairly, and settle with zero drama.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-2">
                      <Link
                        href="/trips"
                        className="inline-flex items-center gap-2 rounded-full bg-[#d8f3a1] px-4 py-2.5 text-xs font-bold text-[#0d2419] transition hover:bg-[#c8e88f]"
                      >
                        Explore trips
                      </Link>
                      <Link
                        href="/trips/new"
                        className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
                      >
                        Post a trip
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-8 text-sm">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d8f3a1]/80">
                        Explore
                      </p>
                      <div className="mt-3 flex flex-col gap-2">
                        <Link href="/trips" className="text-white/70 transition hover:text-white">
                          Trip board
                        </Link>
                        <Link href="/trips/new" className="text-white/70 transition hover:text-white">
                          Post a trip
                        </Link>
                        <Link href="/my-trips" className="text-white/70 transition hover:text-white">
                          My trips
                        </Link>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d8f3a1]/80">
                        Account
                      </p>
                      <div className="mt-3 flex flex-col gap-2">
                        <Link href="/login" className="text-white/70 transition hover:text-white">
                          Sign in
                        </Link>
                        <Link href="/register" className="text-white/70 transition hover:text-white">
                          Create account
                        </Link>
                        <Link href="/verify" className="text-white/70 transition hover:text-white">
                          NID verification
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-5 text-[11px] text-white/40 sm:flex-row sm:items-center">
                  <p>© 2026 সাথী Sathi — built for travelers across Bangladesh.</p>
                  <p>ID documents are manually reviewed. Sathi is not a government agency.</p>
                </div>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}

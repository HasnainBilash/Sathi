import Link from "next/link";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  href?: string;
  showTagline?: boolean;
  variant?: "dark" | "light";
};

function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("h-9 w-9", className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="sathi-mark" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#245c3f" />
          <stop offset="0.55" stopColor="#143524" />
          <stop offset="1" stopColor="#0b1f16" />
        </linearGradient>
        <linearGradient id="sathi-sun" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f2c14e" />
          <stop offset="1" stopColor="#d99a35" />
        </linearGradient>
      </defs>

      <rect width="48" height="48" rx="15" fill="url(#sathi-mark)" />
      <rect
        x="10.5"
        y="10.5"
        width="27"
        height="27"
        rx="10"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />

      <path
        d="M32.2 14.8c-2.8-2.3-7-2.8-10.6-1.5-3.7 1.4-5.9 4.2-5.9 7.6 0 4.6 4.6 6.7 9.1 7.8 4.8 1.2 8.4 2.7 8.4 6.3 0 4-4 6.6-9 6.6-4.5 0-8.4-1.6-12-4.4"
        fill="none"
        stroke="#f7f2e6"
        strokeWidth="5.1"
        strokeLinecap="round"
      />
      <circle cx="34.2" cy="13.2" r="3.1" fill="url(#sathi-sun)" />
      <path
        d="M13.5 34.2h21"
        stroke="#d8f3a1"
        strokeOpacity="0.55"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Logo({
  className,
  href = "/",
  showTagline = true,
  variant = "dark",
}: LogoProps) {
  const accent = variant === "light" ? "#d8f3a1" : "#1d4b35";

  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="Sathi — home"
    >
      <Mark />
      {showTagline && (
        <span className="leading-none">
          <span
            className={cn(
              "block text-[1.05rem] font-extrabold tracking-[-0.03em] transition group-hover:opacity-90",
              variant === "light" ? "text-[#f7f2e6]" : "text-[#14201a]"
            )}
          >
            সাথী <span style={{ color: accent }}>Sathi</span>
          </span>
          <span
            className={cn(
              "mt-1 block text-[8.5px] font-semibold uppercase tracking-[0.17em]",
              variant === "light" ? "text-[#f7f2e6]/60" : "text-[#6b756c]"
            )}
          >
            Group travel, settled.
          </span>
        </span>
      )}
    </Link>
  );
}

import Link from "next/link";
import { cn } from "@/lib/utils";

export default function Logo({
  className,
  href = "/",
  showTagline = true,
}: {
  className?: string;
  href?: string;
  showTagline?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="Sathi — home"
    >
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-600 shadow-sm ring-1 ring-black/10 transition group-hover:shadow-md">
        <svg viewBox="0 0 40 40" className="h-6 w-6" aria-hidden="true">
          <defs>
            <linearGradient id="sathi-mark" x1="8" y1="4" x2="32" y2="36" gradientUnits="userSpaceOnUse">
              <stop stopColor="#34d399" />
              <stop offset="1" stopColor="#052e16" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" rx="12" fill="url(#sathi-mark)" />
          <path
            d="M14.4 13.2c0-1.8 1.5-3.1 3.1-3.1s3.1 1.3 3.1 3.1c0 1.9-1.5 2.8-3.1 2.8s-3.1.9-3.1 2.7c0 1.8 1.5 3.1 3.1 3.1s3.1-1.3 3.1-3.1"
            fill="none"
            stroke="#F7F3E8"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="28.6" cy="11.4" r="1.9" fill="#F2C14E" />
        </svg>
      </span>
      {showTagline && (
        <span className="leading-none">
          <span className="block text-lg font-extrabold tracking-tight text-stone-900">
            সাথী <span className="text-emerald-800">Sathi</span>
          </span>
          <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.16em] text-stone-400">
            Verified Trip Partners
          </span>
        </span>
      )}
    </Link>
  );
}

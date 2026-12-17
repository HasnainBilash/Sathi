"use client";

import { useParams, usePathname } from "next/navigation";

/**
 * Next.js 16 can expose route params through different client contexts depending
 * on rendering/hydration. Read the dynamic segment from useParams and fall back
 * to the URL so client pages never request `/api/.../undefined`.
 */
export function useRouteId(pattern: RegExp): string {
  const params = useParams<Record<string, string>>();
  const pathname = usePathname();

  const fromParams = params ? Object.values(params)[0] : undefined;
  if (typeof fromParams === "string" && fromParams.length > 0) return fromParams;

  return pathname?.match(pattern)?.[1] ?? "";
}

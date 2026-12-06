import { NextResponse } from "next/server";

// In-trip chat is out of scope per TripTrust PRD Section 2
export async function GET() {
  return NextResponse.json(
    { error: "In-trip chat has been removed; use line-item comments in Phase 3" },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: "In-trip chat has been removed; use line-item comments in Phase 3" },
    { status: 410 }
  );
}

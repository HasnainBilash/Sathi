import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Post-trip ratings will be enabled in Phase 5" },
    { status: 501 }
  );
}

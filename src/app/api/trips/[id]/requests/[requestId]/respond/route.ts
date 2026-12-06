import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Join request responses will be enabled in Phase 2" },
    { status: 501 }
  );
}

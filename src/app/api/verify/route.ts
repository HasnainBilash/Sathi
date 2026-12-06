import { NextResponse } from "next/server";

// Legacy prototype endpoint replaced by /api/kyc/submit and /api/admin/kyc/[id]/review
export async function POST() {
  return NextResponse.json(
    { error: "Use /api/kyc/submit for manual KYC verification" },
    { status: 410 }
  );
}

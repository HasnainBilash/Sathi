import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth/guards";
import { readPrivateFile } from "@/lib/storage/privateStorage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const field = req.nextUrl.searchParams.get("field") || "front";

  const submission = await prisma.kycSubmission.findUnique({
    where: { id },
    select: {
      documentFrontUrl: true,
      documentBackUrl: true,
      selfieUrl: true,
    },
  });

  if (!submission) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const targetUrl =
    field === "back"
      ? submission.documentBackUrl
      : field === "selfie"
        ? submission.selfieUrl
        : submission.documentFrontUrl;

  if (!targetUrl) {
    return NextResponse.json({ error: "No image available" }, { status: 404 });
  }

  const file = await readPrivateFile(targetUrl);
  if (!file) {
    return NextResponse.json(
      { error: "File not stored locally (seed placeholder or purged)" },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
    },
  });
}

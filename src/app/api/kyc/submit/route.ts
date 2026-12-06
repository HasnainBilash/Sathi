import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth/guards";
import {
  encryptDocumentNumber,
  hashDocumentNumber,
  normalizeDocumentNumber,
} from "@/lib/crypto/kyc";
import {
  savePrivateDataUrlOrString,
  savePrivateFile,
} from "@/lib/storage/privateStorage";

export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireSessionUser();
    if (error || !user) return error!;

    if (user.kycStatus === "verified") {
      return NextResponse.json(
        { error: "Account is already verified" },
        { status: 400 }
      );
    }

    if (user.kycStatus === "pending") {
      return NextResponse.json(
        { error: "A KYC submission is already under review" },
        { status: 409 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let documentType: "nid" | "passport" = "nid";
    let documentNumber = "";
    let frontUrl = "";
    let backUrl: string | null = null;
    let selfieUrl = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawType = String(formData.get("documentType") || "nid");
      documentType = rawType === "passport" ? "passport" : "nid";
      documentNumber = String(formData.get("documentNumber") || "");

      const frontFile = formData.get("documentFront");
      const backFile = formData.get("documentBack");
      const selfieFile = formData.get("selfie");

      if (!(frontFile instanceof File) || !(selfieFile instanceof File)) {
        return NextResponse.json(
          { error: "Document front image and selfie image are required" },
          { status: 400 }
        );
      }

      frontUrl = await savePrivateFile("kyc", frontFile);
      if (backFile instanceof File && backFile.size > 0) {
        backUrl = await savePrivateFile("kyc", backFile);
      }
      selfieUrl = await savePrivateFile("kyc", selfieFile);
    } else {
      const body = await req.json();
      documentType = body.documentType === "passport" ? "passport" : "nid";
      documentNumber = String(body.documentNumber || "");
      if (!body.documentFront || !body.selfie) {
        return NextResponse.json(
          { error: "Document front image and selfie are required" },
          { status: 400 }
        );
      }
      frontUrl = await savePrivateDataUrlOrString("kyc", String(body.documentFront));
      if (body.documentBack) {
        backUrl = await savePrivateDataUrlOrString("kyc", String(body.documentBack));
      }
      selfieUrl = await savePrivateDataUrlOrString("kyc", String(body.selfie));
    }

    const normalized = normalizeDocumentNumber(documentNumber);
    if (documentType === "nid" && !/^\d{10}$|^\d{13}$|^\d{17}$/.test(normalized)) {
      return NextResponse.json(
        { error: "NID number must be 10, 13, or 17 digits" },
        { status: 400 }
      );
    }
    if (documentType === "passport" && normalized.length < 6) {
      return NextResponse.json(
        { error: "Invalid passport number" },
        { status: 400 }
      );
    }

    const docHash = hashDocumentNumber(documentType, normalized);

    // Prevent duplicate verified or banned accounts using the same ID
    const duplicate = await prisma.kycSubmission.findFirst({
      where: {
        documentNumberHash: docHash,
        userId: { not: user.id },
        OR: [
          { status: "approved" },
          { status: "pending" },
          { user: { bannedAt: { not: null } } },
        ],
      },
      select: { id: true },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: "This identity document is already associated with another account" },
        { status: 409 }
      );
    }

    const encryptedDoc = encryptDocumentNumber(normalized);

    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.kycSubmission.create({
        data: {
          userId: user.id,
          documentType,
          documentNumberHash: docHash,
          documentNumberEncrypted: new Uint8Array(encryptedDoc),
          documentFrontUrl: frontUrl,
          documentBackUrl: backUrl,
          selfieUrl,
          status: "pending",
        },
        select: {
          id: true,
          documentType: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { kycStatus: "pending" },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "KYC submitted for manual review",
        submission,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("KYC submit error:", err);
    return NextResponse.json(
      { error: "Failed to submit KYC" },
      { status: 500 }
    );
  }
}

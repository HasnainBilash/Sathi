import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "crypto";

const DEFAULT_DEV_HASH_SECRET =
  "dev-kyc-hash-secret-change-in-production-32bytes";
const DEFAULT_DEV_ENC_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function getHashSecret(): string {
  return process.env.KYC_HASH_SECRET || DEFAULT_DEV_HASH_SECRET;
}

function getEncryptionKey(): Buffer {
  const hex = process.env.KYC_ENCRYPTION_KEY || DEFAULT_DEV_ENC_KEY;
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) {
    throw new Error("KYC_ENCRYPTION_KEY must be a 32-byte (64 hex chars) key");
  }
  return buf;
}

export function normalizeDocumentNumber(docNumber: string): string {
  return docNumber.replace(/[\s-]+/g, "").trim().toUpperCase();
}

/**
 * Computes a keyed HMAC-SHA256 hash of (documentType + normalized documentNumber).
 * Keyed hashing prevents rainbow-table reversal of low-entropy 10/17-digit NIDs.
 */
export function hashDocumentNumber(
  documentType: "nid" | "passport",
  documentNumber: string
): string {
  const normalized = normalizeDocumentNumber(documentNumber);
  return createHmac("sha256", getHashSecret())
    .update(`${documentType}:${normalized}`)
    .digest("hex");
}

/**
 * Encrypts a document number using AES-256-GCM.
 * Output layout: [12-byte IV][16-byte Auth Tag][Ciphertext]
 */
export function encryptDocumentNumber(documentNumber: string): Buffer {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const normalized = normalizeDocumentNumber(documentNumber);
  const encrypted = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

/**
 * Decrypts an AES-256-GCM encrypted document number buffer.
 */
export function decryptDocumentNumber(payload: Buffer): string {
  if (payload.length < 29) {
    throw new Error("Invalid encrypted document payload");
  }
  const key = getEncryptionKey();
  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const ciphertext = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

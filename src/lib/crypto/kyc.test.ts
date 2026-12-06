import { describe, it, expect } from "vitest";
import {
  decryptDocumentNumber,
  encryptDocumentNumber,
  hashDocumentNumber,
} from "./kyc";

describe("KYC crypto helpers", () => {
  it("computes deterministic keyed HMAC-SHA256 regardless of spacing/casing", () => {
    const h1 = hashDocumentNumber("nid", "1995-2612 34567");
    const h2 = hashDocumentNumber("nid", "1995261234567");
    const h3 = hashDocumentNumber("passport", "1995261234567");

    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(h3);
  });

  it("encrypts and decrypts document numbers via AES-256-GCM", () => {
    const original = "AB 1234-567";
    const encrypted = encryptDocumentNumber(original);
    const decrypted = decryptDocumentNumber(encrypted);

    expect(decrypted).toBe("AB1234567");
  });

  it("fails decryption if ciphertext is tampered with", () => {
    const encrypted = encryptDocumentNumber("1995261234567");
    encrypted[encrypted.length - 1] ^= 0xff;

    expect(() => decryptDocumentNumber(encrypted)).toThrow();
  });
});

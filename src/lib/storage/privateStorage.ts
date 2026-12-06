import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

/**
 * Private storage adapter for sensitive KYC documents and payment receipts.
 * Never stores files under public/. In production, swap to S3/Spaces signed URLs.
 */
const PRIVATE_STORAGE_ROOT = path.join(process.cwd(), ".private_uploads");

export async function savePrivateFile(
  folder: "kyc" | "receipts",
  file: File
): Promise<string> {
  const ext = path.extname(file.name) || ".bin";
  const filename = `${randomUUID()}${ext}`;
  const dir = path.join(PRIVATE_STORAGE_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, filename), buffer);
  return `local://${folder}/${filename}`;
}

export async function savePrivateDataUrlOrString(
  folder: "kyc" | "receipts",
  dataUrl: string
): Promise<string> {
  const dir = path.join(PRIVATE_STORAGE_ROOT, folder);
  await mkdir(dir, { recursive: true });

  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
  if (match) {
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const filename = `${randomUUID()}.${ext}`;
    await writeFile(
      path.join(dir, filename),
      Buffer.from(match[2], "base64")
    );
    return `local://${folder}/${filename}`;
  }

  // Fallback for placeholder/dev strings
  const filename = `${randomUUID()}.txt`;
  await writeFile(path.join(dir, filename), dataUrl, "utf8");
  return `local://${folder}/${filename}`;
}

export async function readPrivateFile(
  storageUrl: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!storageUrl.startsWith("local://")) return null;
  const rel = storageUrl.slice("local://".length);
  const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, rel);
  if (!fullPath.startsWith(PRIVATE_STORAGE_ROOT)) return null;

  try {
    const buffer = await readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : ext === ".webp"
            ? "image/webp"
            : "application/octet-stream";
    return { buffer, contentType };
  } catch {
    return null;
  }
}

export async function deletePrivateFile(storageUrl: string): Promise<void> {
  if (!storageUrl.startsWith("local://")) return;
  const rel = storageUrl.slice("local://".length);
  const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, rel);
  if (!fullPath.startsWith(PRIVATE_STORAGE_ROOT)) return;
  try {
    await unlink(fullPath);
  } catch {
    // Ignore already deleted files
  }
}

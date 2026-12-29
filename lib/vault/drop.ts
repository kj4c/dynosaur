import { lookup } from "node:dns/promises";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";

import { pathExists, writeFileAtomic } from "./fs";
import { isSafeImageFilename } from "./images";
import { withVaultLock } from "./lock";
import { garmentDir, garmentSubdir, isSafeGarmentSlug } from "./paths";
import { validatePngBuffer } from "./png";
import { ensureVaultInitialized } from "./reader";

export const MAX_DROP_BYTES = 15 * 1024 * 1024;

export type DropFolder = "inspo" | "exports";

export type SaveDroppedImageResult =
  | { ok: true; folder: DropFolder; filename: string }
  | { ok: false; error: string };

type DetectedImage = {
  ext: ".png" | ".jpg" | ".webp" | ".gif";
  contentType: string;
};

function detectImage(bytes: Buffer): DetectedImage | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: ".png", contentType: "image/png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: ".jpg", contentType: "image/jpeg" };
  }
  if (
    bytes.length >= 6 &&
    (bytes.subarray(0, 6).toString("ascii") === "GIF87a" ||
      bytes.subarray(0, 6).toString("ascii") === "GIF89a")
  ) {
    return { ext: ".gif", contentType: "image/gif" };
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: ".webp", contentType: "image/webp" };
  }
  return null;
}

function sanitizeBaseName(name: string): string {
  const base = path.basename(name).replace(/\.[^.]+$/, "");
  const cleaned = base
    .replace(/[^A-Za-z0-9._ -]+/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .replace(/[-. ]+$/g, "")
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : "drop";
}

async function uniqueFilename(
  folderPath: string,
  preferred: string,
  ext: string,
): Promise<string> {
  const stem = sanitizeBaseName(preferred);
  let candidate = `${stem}${ext}`;
  let suffix = 2;
  while (
    !isSafeImageFilename(candidate) ||
    (await pathExists(path.join(folderPath, candidate)))
  ) {
    candidate = `${stem}-${suffix}${ext}`;
    suffix += 1;
  }
  return candidate;
}

function isPrivateAddress(address: string): boolean {
  if (address === "127.0.0.1" || address === "::1" || address === "0.0.0.0") {
    return true;
  }
  if (net.isIP(address) === 4) {
    const parts = address.split(".").map(Number);
    const [a, b] = parts;
    return (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a === 0
    );
  }
  const normalized = address.toLowerCase();
  return (
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80") ||
    normalized === "::"
  );
}

export function isPublicHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return false;
    }
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "0.0.0.0" ||
      isPrivateAddress(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function assertPublicHost(hostname: string): Promise<void> {
  const records = await lookup(hostname, { all: true });
  if (records.length === 0 || records.some((record) => isPrivateAddress(record.address))) {
    throw new Error("That image host is not allowed.");
  }
}

function extractImageUrlFromHtml(html: string, baseUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      try {
        return new URL(match[1], baseUrl).toString();
      } catch {
        continue;
      }
    }
  }
  return null;
}

async function readLimitedBody(response: Response): Promise<Buffer> {
  const lengthHeader = response.headers.get("content-length");
  if (lengthHeader && Number(lengthHeader) > MAX_DROP_BYTES) {
    throw new Error("Image is larger than 15 MB.");
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_DROP_BYTES) {
    throw new Error("Image is larger than 15 MB.");
  }
  return bytes;
}

export async function fetchRemoteImage(
  sourceUrl: string,
  hops = 0,
): Promise<{ bytes: Buffer; filename: string }> {
  if (hops > 4) {
    throw new Error("Too many redirects while fetching that image.");
  }
  if (!isPublicHttpUrl(sourceUrl)) {
    throw new Error("Only public http(s) image links can be dropped.");
  }

  const url = new URL(sourceUrl);
  await assertPublicHost(url.hostname);

  const response = await fetch(url, {
    redirect: "manual",
    headers: { Accept: "image/*,text/html;q=0.8" },
    signal: AbortSignal.timeout(12000),
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location) {
      throw new Error("Image redirect was missing a location.");
    }
    return fetchRemoteImage(new URL(location, url).toString(), hops + 1);
  }

  if (!response.ok) {
    throw new Error("Could not download that image.");
  }

  const bytes = await readLimitedBody(response);
  const detected = detectImage(bytes);
  if (detected) {
    const nameFromUrl = path.basename(url.pathname) || "pinterest";
    return { bytes, filename: nameFromUrl };
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/html") || bytes.subarray(0, 32).toString("utf8").includes("<")) {
    const nested = extractImageUrlFromHtml(bytes.toString("utf8"), url.toString());
    if (!nested) {
      throw new Error("That page did not include a downloadable image.");
    }
    return fetchRemoteImage(nested, hops + 1);
  }

  throw new Error("Dropped data was not a supported image.");
}

export async function saveDroppedImage(options: {
  slug: string;
  folder: DropFolder;
  bytes: Buffer;
  filename?: string;
  vaultRootOverride?: string;
}): Promise<SaveDroppedImageResult> {
  if (!isSafeGarmentSlug(options.slug)) {
    return { ok: false, error: "Unknown garment." };
  }
  if (options.folder !== "inspo" && options.folder !== "exports") {
    return { ok: false, error: "Drops are only allowed in inspo or exports." };
  }
  if (options.bytes.length === 0 || options.bytes.length > MAX_DROP_BYTES) {
    return { ok: false, error: "Image is empty or larger than 15 MB." };
  }

  const detected = detectImage(options.bytes);
  if (!detected) {
    return { ok: false, error: "Drop a PNG, JPEG, WebP, or GIF image." };
  }
  if (options.folder === "exports") {
    const png = validatePngBuffer(options.bytes);
    if (!png.ok) {
      return { ok: false, error: "Exports only accept complete PNG files." };
    }
  }

  const { vaultRoot } = await ensureVaultInitialized(options.vaultRootOverride);
  return withVaultLock(`${vaultRoot}::${options.slug}`, async () => {
    const garmentPath = garmentDir(vaultRoot, options.slug);
    if (!(await pathExists(garmentPath))) {
      return { ok: false, error: "Unknown garment." };
    }

    const folderPath = garmentSubdir(vaultRoot, options.slug, options.folder);
    await fs.mkdir(folderPath, { recursive: true });
    const filename = await uniqueFilename(
      folderPath,
      options.filename ?? "drop",
      detected.ext,
    );
    await writeFileAtomic(path.join(folderPath, filename), options.bytes);
    return { ok: true, folder: options.folder, filename };
  });
}

export function firstDroppedUrl(values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (!value) {
      continue;
    }
    const lines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));
    for (const line of lines) {
      if (isPublicHttpUrl(line)) {
        return line;
      }
      const htmlMatch = line.match(/https?:\/\/[^\s"'<>]+/i);
      if (htmlMatch && isPublicHttpUrl(htmlMatch[0])) {
        return htmlMatch[0];
      }
    }
  }
  return null;
}

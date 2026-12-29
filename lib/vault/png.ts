const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

export type PngValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

function readChunk(
  buffer: Buffer,
  offset: number,
): { type: string; nextOffset: number } | null {
  if (offset + 12 > buffer.length) {
    return null;
  }

  const length = buffer.readUInt32BE(offset);
  const dataStart = offset + 8;
  const dataEnd = dataStart + length;
  const nextOffset = dataEnd + 4;

  if (nextOffset > buffer.length) {
    return null;
  }

  const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
  if (!/^[A-Za-z]{4}$/.test(type)) {
    return null;
  }

  return { type, nextOffset };
}

/**
 * Accept only complete PNG files. Truncated writes, missing IEND, and non-PNG
 * bytes are rejected so history never archives a partial export.
 */
export function validatePngBuffer(buffer: Buffer): PngValidationResult {
  if (buffer.length < PNG_SIGNATURE.length + 12) {
    return { ok: false, reason: "PNG is empty or truncated" };
  }

  if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    return { ok: false, reason: "File is not a PNG" };
  }

  let offset = PNG_SIGNATURE.length;
  let sawIhdr = false;
  let sawIend = false;

  while (offset < buffer.length) {
    const chunk = readChunk(buffer, offset);
    if (!chunk) {
      return { ok: false, reason: "PNG is truncated or corrupt" };
    }

    if (!sawIhdr) {
      if (chunk.type !== "IHDR") {
        return { ok: false, reason: "PNG is missing IHDR" };
      }
      sawIhdr = true;
    }

    offset = chunk.nextOffset;

    if (chunk.type === "IEND") {
      sawIend = true;
      break;
    }
  }

  if (!sawIhdr || !sawIend) {
    return { ok: false, reason: "PNG is incomplete" };
  }

  if (offset !== buffer.length) {
    return { ok: false, reason: "PNG has trailing data after IEND" };
  }

  return { ok: true };
}

export function isPngFilename(filename: string): boolean {
  return filename.toLowerCase().endsWith(".png") && !filename.startsWith(".");
}

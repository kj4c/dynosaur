import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  isSafeImageFilename,
  readGarmentImage,
  resolveGarmentImage,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-images-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("safe garment image serving", () => {
  it("accepts plain image filenames and rejects traversal", () => {
    expect(isSafeImageFilename("keith1.jpg")).toBe(true);
    expect(isSafeImageFilename("look book.png")).toBe(true);
    expect(isSafeImageFilename("../meta.json")).toBe(false);
    expect(isSafeImageFilename("..\\secret.png")).toBe(false);
    expect(isSafeImageFilename("nested/file.png")).toBe(false);
    expect(isSafeImageFilename(".hidden.png")).toBe(false);
    expect(isSafeImageFilename("notes.txt")).toBe(false);
  });

  it("reads images from inspo, exports, and history only", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Image Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    await fs.writeFile(path.join(garmentPath, "inspo", "ref.jpg"), "jpeg-bytes");
    await fs.writeFile(
      path.join(garmentPath, "exports", "current.png"),
      makePng(10, 20, 30),
    );
    await fs.writeFile(
      path.join(garmentPath, "history", "old.png"),
      makePng(1, 2, 3),
    );
    await fs.writeFile(path.join(garmentPath, "raw", "source.psd"), "raw-bytes");
    await fs.writeFile(path.join(garmentPath, "meta.json"), "{}\n");

    const inspo = await readGarmentImage({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      folder: "inspo",
      filename: "ref.jpg",
    });
    expect(inspo?.contentType).toBe("image/jpeg");
    expect(inspo?.bytes.toString()).toBe("jpeg-bytes");

    await expect(
      resolveGarmentImage({
        vaultRootOverride: vaultRoot,
        slug: created.slug,
        folder: "raw",
        filename: "source.psd",
      }),
    ).resolves.toBeNull();

    await expect(
      resolveGarmentImage({
        vaultRootOverride: vaultRoot,
        slug: created.slug,
        folder: "inspo",
        filename: "../meta.json",
      }),
    ).resolves.toBeNull();

    await expect(
      resolveGarmentImage({
        vaultRootOverride: vaultRoot,
        slug: "../image-hoodie",
        folder: "inspo",
        filename: "ref.jpg",
      }),
    ).resolves.toBeNull();
  });
});

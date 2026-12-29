import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  firstDroppedUrl,
  getGarmentDetail,
  isPublicHttpUrl,
  saveDroppedImage,
  saveInspoAnnotations,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-drop-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("dropped images and inspo markup", () => {
  it("saves dropped inspo and export images without touching raw/", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Drop Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    const rawFile = path.join(garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "keep-raw", "utf8");

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const inspo = await saveDroppedImage({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      folder: "inspo",
      bytes: jpeg,
      filename: "pin.jpg",
    });
    expect(inspo).toMatchObject({ ok: true, folder: "inspo", filename: "pin.jpg" });

    const exported = await saveDroppedImage({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      folder: "exports",
      bytes: makePng(12, 34, 56),
      filename: "look.png",
    });
    expect(exported).toMatchObject({
      ok: true,
      folder: "exports",
      filename: "look.png",
    });

    const rejected = await saveDroppedImage({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      folder: "exports",
      bytes: jpeg,
      filename: "nope.jpg",
    });
    expect(rejected.ok).toBe(false);
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");
  });

  it("persists pen strokes next to the original inspo image", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Markup Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    await fs.writeFile(
      path.join(vaultRoot, created.slug, "inspo", "ref.jpg"),
      Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    );

    const saved = await saveInspoAnnotations({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      filename: "ref.jpg",
      strokes: [
        {
          color: "#ef4444",
          width: 0.012,
          points: [
            { x: 0.1, y: 0.2 },
            { x: 0.4, y: 0.5 },
          ],
        },
      ],
    });
    expect(saved.ok).toBe(true);

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.inspo[0]?.annotations).toHaveLength(1);
    expect(
      await fs.readFile(path.join(vaultRoot, created.slug, "inspo", "ref.jpg")),
    ).toEqual(Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  });

  it("accepts public image links and rejects local URLs", () => {
    expect(isPublicHttpUrl("https://i.pinimg.com/example.jpg")).toBe(true);
    expect(isPublicHttpUrl("http://127.0.0.1/secret.png")).toBe(false);
    expect(isPublicHttpUrl("file:///tmp/image.png")).toBe(false);
    expect(
      firstDroppedUrl([
        "",
        '<img src="https://i.pinimg.com/736x/ab/cd/ef.jpg">',
      ]),
    ).toBe("https://i.pinimg.com/736x/ab/cd/ef.jpg");
  });
});

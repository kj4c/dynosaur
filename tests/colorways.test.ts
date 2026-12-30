import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  getGarmentDetail,
  parseGarmentMetaJson,
  updateColorwayPresets,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-colorways-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("colorway preset persistence", () => {
  it("saves favorites to meta.json without touching raw/", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Colorway Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    const rawFile = path.join(garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "keep-raw", "utf8");
    await fs.writeFile(
      path.join(garmentPath, "exports", "print.png"),
      makePng(40, 80, 200),
    );

    const saved = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: [
        {
          id: "navy-chest-gold",
          tee: "navy",
          placement: "chest",
          tint: "gold",
          favorite: true,
          name: "Navy chest gold",
          offsetX: 4.5,
          offsetY: -3,
          scale: 125,
        },
      ],
    });
    expect(saved.ok).toBe(true);

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.colorways).toEqual([
      {
        id: "navy-chest-gold",
        tee: "navy",
        placement: "chest",
        tint: "gold",
        favorite: true,
        style: "boxy_fit",
        name: "Navy chest gold",
        offsetX: 4.5,
        offsetY: -3,
        scale: 125,
      },
    ]);
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.colorways).toHaveLength(1);
    expect(detail?.currentExport).toBe("print.png");
  });

  it("migrates legacy string colorways and still saves new presets", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Legacy Colorway", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    await fs.writeFile(
      path.join(garmentPath, "meta.json"),
      `${JSON.stringify({ name: "Legacy Colorway", colorways: ["stone"] }, null, 2)}\n`,
      "utf8",
    );

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.colorways[0]).toMatchObject({
      id: "legacy-stone",
      tee: "stone",
      placement: "center",
      tint: "original",
    });

    const saved = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: [
        ...(detail?.colorways ?? []),
        {
          id: "black-back-white",
          tee: "black",
          placement: "back",
          tint: "white",
        },
      ],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }
    expect(saved.colorways.map((preset) => preset.id)).toEqual([
      "legacy-stone",
      "black-back-white",
    ]);
  });

  it("keeps an empty current export so the matrix can show a missing-PNG state", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Empty Export Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.currentExport).toBeNull();
    expect(detail?.colorways).toEqual([]);
  });

  it("rejects invalid presets and leaves meta.json unchanged", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Reject Colorway", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const metaPath = path.join(vaultRoot, created.slug, "meta.json");
    const before = await fs.readFile(metaPath, "utf8");
    const rejected = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: [{ id: "bad id", tee: "navy", placement: "chest", tint: "gold" }],
    });
    expect(rejected.ok).toBe(false);
    expect(await fs.readFile(metaPath, "utf8")).toBe(before);

    const missing = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: undefined,
    });
    expect(missing.ok).toBe(false);
    expect(await fs.readFile(metaPath, "utf8")).toBe(before);

    const badScale = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: [
        {
          id: "navy-chest-gold",
          tee: "navy",
          placement: "chest",
          tint: "gold",
          scale: 240,
        },
      ],
    });
    expect(badScale.ok).toBe(false);
    expect(await fs.readFile(metaPath, "utf8")).toBe(before);
  });

  it("refuses to save presets when meta.json is invalid or the slug is unsafe", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Invalid Meta Colorway", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const metaPath = path.join(vaultRoot, created.slug, "meta.json");
    await fs.writeFile(metaPath, "{not json", "utf8");
    const invalidMeta = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      colorways: [],
    });
    expect(invalidMeta.ok).toBe(false);
    expect(await fs.readFile(metaPath, "utf8")).toBe("{not json");

    const unsafe = await updateColorwayPresets({
      vaultRootOverride: vaultRoot,
      slug: "../raw",
      colorways: [],
    });
    expect(unsafe.ok).toBe(false);
  });
});

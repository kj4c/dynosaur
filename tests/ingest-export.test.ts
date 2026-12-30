import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  getGarmentDetail,
  ingestExportPng,
  parseGarmentMetaJson,
  updateColorwayPresets,
  updateVersionNote,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-ingest-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

async function setupGarment(): Promise<{
  vaultRoot: string;
  slug: string;
  garmentPath: string;
  exportsDir: string;
  historyDir: string;
}> {
  const vaultRoot = await makeTempVaultRoot();
  const created = await createGarment("Watch Hoodie", vaultRoot);
  if (!created.ok) {
    throw new Error(created.error);
  }

  const garmentPath = path.join(vaultRoot, created.slug);
  return {
    vaultRoot,
    slug: created.slug,
    garmentPath,
    exportsDir: path.join(garmentPath, "exports"),
    historyDir: path.join(garmentPath, "history"),
  };
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("PNG export ingest", () => {
  it("records the first valid PNG without writing history", async () => {
    const garment = await setupGarment();
    const png = makePng(220, 40, 40);
    const exportPath = path.join(garment.exportsDir, "first.png");
    await fs.writeFile(exportPath, png);

    const rawFile = path.join(garment.garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "untouched-raw", "utf8");

    const result = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: exportPath,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.status).toBe("ingested");
    expect(result.archived).toBeNull();
    expect(result.current?.filename).toBe("first.png");

    const history = await fs.readdir(garment.historyDir);
    expect(history).toEqual([]);

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garment.garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.currentExport?.filename).toBe("first.png");
    expect(parsed.meta.versions).toEqual([]);
    expect(parsed.meta.currentExport?.note).toBe("");
    expect(await fs.readFile(rawFile, "utf8")).toBe("untouched-raw");
    expect(await fs.readFile(exportPath)).toEqual(png);
  });

  it("archives the previous current image into history and updates meta.json atomically", async () => {
    const garment = await setupGarment();
    const first = makePng(220, 40, 40);
    const second = makePng(40, 80, 200);
    const firstPath = path.join(garment.exportsDir, "first.png");
    const secondPath = path.join(garment.exportsDir, "second.png");

    await fs.writeFile(firstPath, first);
    const initial = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: firstPath,
      now: new Date("2026-12-28T22:00:00.000Z"),
    });
    expect(initial.ok).toBe(true);

    await fs.writeFile(secondPath, second);
    const replaced = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: secondPath,
      now: new Date("2026-12-28T23:15:00.000Z"),
    });

    expect(replaced.ok).toBe(true);
    if (!replaced.ok) {
      return;
    }
    expect(replaced.status).toBe("ingested");
    expect(replaced.archived).toBe("2026-12-28T23-15-00-000Z-first.png");
    expect(replaced.current?.filename).toBe("second.png");

    const historyFiles = await fs.readdir(garment.historyDir);
    expect(historyFiles).toEqual(["2026-12-28T23-15-00-000Z-first.png"]);
    expect(
      await fs.readFile(path.join(garment.historyDir, historyFiles[0]!)),
    ).toEqual(first);

    const metaRaw = await fs.readFile(
      path.join(garment.garmentPath, "meta.json"),
      "utf8",
    );
    const parsed = parseGarmentMetaJson(metaRaw);
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.currentExport?.filename).toBe("second.png");
    expect(parsed.meta.versions).toHaveLength(1);
    expect(parsed.meta.versions[0]?.filename).toBe(
      "2026-12-28T23-15-00-000Z-first.png",
    );
    expect(parsed.meta.versions[0]?.note).toBe("");

    const leftovers = (await fs.readdir(garment.garmentPath)).filter((name) =>
      name.includes(".tmp"),
    );
    expect(leftovers).toEqual([]);
  });

  it("rejects corrupt and incomplete PNG files without changing meta.json", async () => {
    const garment = await setupGarment();
    const validPath = path.join(garment.exportsDir, "valid.png");
    await fs.writeFile(validPath, makePng(10, 20, 30));
    const initial = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: validPath,
    });
    expect(initial.ok).toBe(true);

    const metaBefore = await fs.readFile(
      path.join(garment.garmentPath, "meta.json"),
      "utf8",
    );

    const corruptPath = path.join(garment.exportsDir, "corrupt.png");
    await fs.writeFile(corruptPath, Buffer.from("not-a-png"));
    const corrupt = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: corruptPath,
    });
    expect(corrupt).toMatchObject({ ok: false });

    const incompletePath = path.join(garment.exportsDir, "incomplete.png");
    const truncated = makePng(10, 20, 30).subarray(0, 24);
    await fs.writeFile(incompletePath, truncated);
    const incomplete = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: incompletePath,
    });
    expect(incomplete).toMatchObject({ ok: false });

    expect(
      await fs.readFile(path.join(garment.garmentPath, "meta.json"), "utf8"),
    ).toBe(metaBefore);
    expect(await fs.readdir(garment.historyDir)).toEqual([]);
  });

  it("carries a current version note into history when a new PNG is ingested", async () => {
    const garment = await setupGarment();
    const firstPath = path.join(garment.exportsDir, "first.png");
    const secondPath = path.join(garment.exportsDir, "second.png");
    await fs.writeFile(firstPath, makePng(220, 40, 40));
    const initial = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: firstPath,
      now: new Date("2026-12-28T22:00:00.000Z"),
    });
    expect(initial.ok).toBe(true);

    const noted = await updateVersionNote({
      vaultRootOverride: garment.vaultRoot,
      slug: garment.slug,
      versionId: "current",
      note: "widened chest print 15%",
    });
    expect(noted.ok).toBe(true);

    await fs.writeFile(secondPath, makePng(40, 80, 200));
    const replaced = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: secondPath,
      now: new Date("2026-12-28T23:15:00.000Z"),
    });
    expect(replaced.ok).toBe(true);

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garment.garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.currentExport?.note).toBe("");
    expect(parsed.meta.versions[0]?.note).toBe("widened chest print 15%");
  });

  it("ingests a dropped PNG on garment load even when colorways are saved objects", async () => {
    const garment = await setupGarment();
    const firstPath = path.join(garment.exportsDir, "first.png");
    const secondPath = path.join(garment.exportsDir, "newest.png");
    const rawFile = path.join(garment.garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "keep-raw", "utf8");
    await fs.writeFile(firstPath, makePng(220, 40, 40));
    const initial = await ingestExportPng({
      vaultRoot: garment.vaultRoot,
      slug: garment.slug,
      filePath: firstPath,
      now: new Date("2026-12-28T22:00:00.000Z"),
    });
    expect(initial.ok).toBe(true);

    const saved = await updateColorwayPresets({
      vaultRootOverride: garment.vaultRoot,
      slug: garment.slug,
      colorways: [
        {
          id: "navy-chest-gold",
          tee: "navy",
          placement: "chest",
          tint: "gold",
          favorite: true,
          style: "boxy_fit",
        },
      ],
    });
    expect(saved.ok).toBe(true);

    await fs.writeFile(secondPath, makePng(40, 80, 200));
    const detail = await getGarmentDetail(garment.slug, garment.vaultRoot);
    expect(detail?.currentExport).toBe("newest.png");
    expect(detail?.colorways).toHaveLength(1);
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garment.garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.currentExport?.filename).toBe("newest.png");
    expect(parsed.meta.versions).toHaveLength(1);
    expect(parsed.meta.versions[0]?.sourceFilename).toBe("first.png");
  });
});

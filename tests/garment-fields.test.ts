import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  getGarmentDetail,
  ingestExportPng,
  parseGarmentMetaJson,
  tipForCombo,
  updateGarmentFields,
  updateVersionNote,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-fields-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("garment fields, version notes, and history timeline", () => {
  it("persists status, fabric, and print without touching raw/", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Field Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    const rawFile = path.join(garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "keep-raw", "utf8");

    const updated = await updateGarmentFields({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      status: "draft",
      fabric: "450gsm Cotton Fleece",
      print: "Puff Print",
    });
    expect(updated.ok).toBe(true);

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.status).toBe("draft");
    expect(parsed.meta.fabric).toBe("450gsm Cotton Fleece");
    expect(parsed.meta.print).toBe("Puff Print");
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");

    const rejected = await updateGarmentFields({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      status: "shipped",
    });
    expect(rejected.ok).toBe(false);
  });

  it("lists every archived version and saves notes on current and older files", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("History Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    const exportsDir = path.join(garmentPath, "exports");
    const firstPath = path.join(exportsDir, "first.png");
    const secondPath = path.join(exportsDir, "second.png");
    const thirdPath = path.join(exportsDir, "third.png");

    await fs.writeFile(firstPath, makePng(220, 40, 40));
    await ingestExportPng({
      vaultRoot,
      slug: created.slug,
      filePath: firstPath,
      now: new Date("2026-12-28T22:00:00.000Z"),
    });
    await fs.writeFile(secondPath, makePng(40, 80, 200));
    await ingestExportPng({
      vaultRoot,
      slug: created.slug,
      filePath: secondPath,
      now: new Date("2026-12-28T23:00:00.000Z"),
    });
    await fs.writeFile(thirdPath, makePng(10, 200, 40));
    await ingestExportPng({
      vaultRoot,
      slug: created.slug,
      filePath: thirdPath,
      now: new Date("2026-12-28T23:30:00.000Z"),
    });

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.versions.map((version) => version.filename)).toEqual([
      "third.png",
      "2026-12-28T23-30-00-000Z-second.png",
      "2026-12-28T23-00-00-000Z-first.png",
    ]);
    expect(detail?.versions[0]?.kind).toBe("current");
    expect(detail?.versions.filter((version) => version.kind === "history")).toHaveLength(
      2,
    );

    const currentNote = await updateVersionNote({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      versionId: "current",
      note: "final chest width",
    });
    expect(currentNote.ok).toBe(true);

    const olderNote = await updateVersionNote({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      versionId: "2026-12-28T23-00-00-000Z-first.png",
      note: "first strike-off",
    });
    expect(olderNote.ok).toBe(true);

    const reloaded = await getGarmentDetail(created.slug, vaultRoot);
    expect(reloaded?.versions[0]?.note).toBe("final chest width");
    expect(
      reloaded?.versions.find(
        (version) => version.filename === "2026-12-28T23-00-00-000Z-first.png",
      )?.note,
    ).toBe("first strike-off");
  });

  it("returns a combo tip when fabric and print are both set", () => {
    expect(tipForCombo("450gsm Cotton Fleece", "Puff Print")).toMatch(/Puff print/);
    expect(tipForCombo(null, "Puff Print")).toBeNull();
  });
});

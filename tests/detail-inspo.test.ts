import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  getGarmentDetail,
  parseGarmentMetaJson,
  updateInspoItem,
} from "@/lib/vault";

import { makePng } from "./png-fixture";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-detail-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("garment detail and inspo persistence", () => {
  it("lists inspo images and the latest export plus previous history version", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Detail Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    await fs.writeFile(path.join(garmentPath, "inspo", "keith1.jpg"), "one");
    await fs.writeFile(path.join(garmentPath, "inspo", "keith2.jpg"), "two");
    await fs.writeFile(
      path.join(garmentPath, "exports", "second.png"),
      makePng(40, 80, 200),
    );
    await fs.writeFile(
      path.join(garmentPath, "history", "first.png"),
      makePng(220, 40, 40),
    );

    const detail = await getGarmentDetail(created.slug, vaultRoot);
    expect(detail?.inspo.map((item) => item.filename)).toEqual([
      "keith1.jpg",
      "keith2.jpg",
    ]);
    expect(detail?.currentExport).toBe("second.png");
    expect(detail?.previousExport).toBe("first.png");
  });

  it("persists Select for AI and notes to meta.json", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Inspo Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const garmentPath = path.join(vaultRoot, created.slug);
    const rawFile = path.join(garmentPath, "raw", "source.psd");
    await fs.writeFile(rawFile, "keep-raw", "utf8");
    await fs.writeFile(path.join(garmentPath, "inspo", "keith1.jpg"), "inspo");

    const selected = await updateInspoItem({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      filename: "keith1.jpg",
      selectedForAi: true,
      note: "rib height",
    });
    expect(selected.ok).toBe(true);

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.inspo).toEqual([
      {
        filename: "keith1.jpg",
        note: "rib height",
        selectedForAi: true,
      },
    ]);

    const reloaded = await getGarmentDetail(created.slug, vaultRoot);
    expect(reloaded?.inspo[0]).toMatchObject({
      filename: "keith1.jpg",
      note: "rib height",
      selectedForAi: true,
      annotations: [],
    });
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");
  });

  it("rejects traversal filenames when updating inspo", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const created = await createGarment("Safe Hoodie", vaultRoot);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const result = await updateInspoItem({
      vaultRootOverride: vaultRoot,
      slug: created.slug,
      filename: "../meta.json",
      selectedForAi: true,
    });
    expect(result.ok).toBe(false);
  });
});

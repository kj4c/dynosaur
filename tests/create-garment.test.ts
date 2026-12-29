import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  createGarment,
  parseGarmentMetaJson,
  slugifyGarmentName,
} from "@/lib/vault";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-create-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("createGarment", () => {
  it("slugifies names into safe folder names", () => {
    expect(slugifyGarmentName("Boxy Charcoal Hoodie")).toBe(
      "boxy-charcoal-hoodie",
    );
    expect(slugifyGarmentName("  Café Hoodie  ")).toBe("cafe-hoodie");
  });

  it("creates subfolders and a valid default meta.json", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const result = await createGarment("Boxy Charcoal Hoodie", vaultRoot);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.slug).toBe("boxy-charcoal-hoodie");
    const garmentPath = path.join(vaultRoot, result.slug);

    for (const subdir of ["raw", "exports", "history", "inspo"]) {
      const stat = await fs.stat(path.join(garmentPath, subdir));
      expect(stat.isDirectory()).toBe(true);
    }

    const parsed = parseGarmentMetaJson(
      await fs.readFile(path.join(garmentPath, "meta.json"), "utf8"),
    );
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.name).toBe("Boxy Charcoal Hoodie");
    expect(parsed.meta.status).toBe("idea");
    expect(parsed.meta.currentExport).toBeNull();
  });

  it("rejects a duplicate slug without overwriting existing files", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const first = await createGarment("Boxy Charcoal Hoodie", vaultRoot);
    expect(first.ok).toBe(true);

    const garmentPath = path.join(vaultRoot, "boxy-charcoal-hoodie");
    const rawFile = path.join(garmentPath, "raw", "source.psd");
    const metaPath = path.join(garmentPath, "meta.json");
    await fs.writeFile(rawFile, "keep-raw", "utf8");
    await fs.writeFile(
      metaPath,
      `${JSON.stringify({ name: "Keep Me", status: "draft", tags: ["custom"] }, null, 2)}\n`,
      "utf8",
    );

    const duplicate = await createGarment("boxy charcoal hoodie", vaultRoot);

    expect(duplicate).toMatchObject({
      ok: false,
      code: "duplicate",
    });
    expect(await fs.readFile(rawFile, "utf8")).toBe("keep-raw");
    expect(await fs.readFile(metaPath, "utf8")).toContain("Keep Me");
  });

  it("rejects invalid names that cannot form a safe slug", async () => {
    const vaultRoot = await makeTempVaultRoot();

    await expect(createGarment("   ", vaultRoot)).resolves.toMatchObject({
      ok: false,
      code: "invalid-name",
    });
    await expect(createGarment("!!!", vaultRoot)).resolves.toMatchObject({
      ok: false,
      code: "invalid-slug",
    });
  });
});

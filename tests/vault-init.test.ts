import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  SAMPLE_GARMENT_SLUG,
  ensureVaultInitialized,
  listGarments,
} from "@/lib/vault";

const tempDirs: string[] = [];

async function makeTempVaultRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-vault-"));
  tempDirs.push(dir);
  return path.join(dir, "garments");
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("missing-vault initialization", () => {
  it("creates the sample garment folder, README, and subfolders when the vault is missing", async () => {
    const vaultRoot = await makeTempVaultRoot();

    const result = await ensureVaultInitialized(vaultRoot);
    const sampleDir = path.join(vaultRoot, SAMPLE_GARMENT_SLUG);

    expect(result.createdVaultRoot).toBe(true);
    expect(result.createdSample).toBe(true);
    expect(result.vaultRoot).toBe(path.resolve(vaultRoot));

    for (const subdir of ["raw", "exports", "history", "inspo"]) {
      const stat = await fs.stat(path.join(sampleDir, subdir));
      expect(stat.isDirectory()).toBe(true);
    }

    const readme = await fs.readFile(path.join(sampleDir, "README.md"), "utf8");
    expect(readme).toContain("sample-hoodie");
    expect(readme).toContain("raw/");

    const meta = JSON.parse(
      await fs.readFile(path.join(sampleDir, "meta.json"), "utf8"),
    ) as { name: string; status: string; tags: string[] };
    expect(meta.name).toBe("Sample Hoodie");
    expect(meta.status).toBe("idea");
    expect(meta.tags).toEqual(["sample"]);
  });

  it("does not rewrite an existing sample folder or files inside raw/", async () => {
    const vaultRoot = await makeTempVaultRoot();
    await ensureVaultInitialized(vaultRoot);

    const sampleDir = path.join(vaultRoot, SAMPLE_GARMENT_SLUG);
    const rawFile = path.join(sampleDir, "raw", "source.psd");
    const readmePath = path.join(sampleDir, "README.md");
    await fs.writeFile(rawFile, "original-artwork", "utf8");
    await fs.writeFile(readmePath, "custom readme", "utf8");

    const second = await ensureVaultInitialized(vaultRoot);

    expect(second.createdSample).toBe(false);
    expect(await fs.readFile(rawFile, "utf8")).toBe("original-artwork");
    expect(await fs.readFile(readmePath, "utf8")).toBe("custom readme");
  });

  it("lists initialized garments with status and tags", async () => {
    const vaultRoot = await makeTempVaultRoot();
    const { garments } = await listGarments(vaultRoot);

    expect(garments).toHaveLength(1);
    expect(garments[0]).toMatchObject({
      slug: "sample-hoodie",
      name: "Sample Hoodie",
      status: "idea",
      tags: ["sample"],
      metaOk: true,
    });
  });
});

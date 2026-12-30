import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  readBlankImage,
  resolveBlankImage,
  resolveBlanksRoot,
} from "@/lib/vault";

const tempDirs: string[] = [];

async function makeTempBlanksRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dynosaur-blanks-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("blank mockup image serving", () => {
  it("defaults the blanks root outside the garment vault", () => {
    expect(resolveBlanksRoot()).toBe(
      path.join(os.homedir(), "Developer", "dynosaur_blanks"),
    );
  });

  it("reads an allowlisted front or back webp and rejects traversal", async () => {
    const blanksRoot = await makeTempBlanksRoot();
    const frontDir = path.join(blanksRoot, "boxy_fit", "black");
    await fs.mkdir(frontDir, { recursive: true });
    await fs.writeFile(path.join(frontDir, "front.webp"), "blank-front");
    await fs.writeFile(path.join(blanksRoot, "secret.webp"), "nope");

    const resolved = await resolveBlankImage({
      blanksRootOverride: blanksRoot,
      style: "boxy_fit",
      color: "black",
      view: "front",
    });
    expect(resolved?.filePath).toBe(path.join(frontDir, "front.webp"));

    const image = await readBlankImage({
      blanksRootOverride: blanksRoot,
      style: "boxy_fit",
      color: "black",
      view: "front",
    });
    expect(image?.contentType).toBe("image/webp");
    expect(image?.bytes.toString()).toBe("blank-front");

    expect(
      await resolveBlankImage({
        blanksRootOverride: blanksRoot,
        style: "../boxy_fit",
        color: "black",
        view: "front",
      }),
    ).toBeNull();
    expect(
      await resolveBlankImage({
        blanksRootOverride: blanksRoot,
        style: "boxy_fit",
        color: "charcoal",
        view: "front",
      }),
    ).toBeNull();
    expect(
      await resolveBlankImage({
        blanksRootOverride: blanksRoot,
        style: "boxy_fit",
        color: "black",
        view: "../secret.webp",
      }),
    ).toBeNull();
  });
});

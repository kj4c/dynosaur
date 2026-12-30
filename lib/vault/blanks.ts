import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import {
  blankViewForPlacement,
  colorsForBlankStyle,
  isBlankStyle,
  isBlankView,
  type BlankView,
} from "./colorway-catalog";
import { pathExists } from "./fs";
import type { BlankStyle, TeeColor } from "./schema";

export type ResolvedBlankImage = {
  style: BlankStyle;
  color: TeeColor;
  view: BlankView;
  filePath: string;
  contentType: "image/webp";
};

/** Blank mockup photos live outside the git repo and garment vault. */
export function resolveBlanksRoot(override?: string): string {
  if (override && override.trim().length > 0) {
    return path.resolve(override);
  }

  const fromEnv = process.env.DYNOSAUR_BLANKS_ROOT;
  if (fromEnv && fromEnv.trim().length > 0) {
    return path.resolve(fromEnv);
  }

  return path.join(os.homedir(), "Developer", "dynosaur_blanks");
}

function isInsideDir(parentDir: string, targetPath: string): boolean {
  const relative = path.relative(parentDir, targetPath);
  return (
    relative !== "" &&
    !relative.startsWith("..") &&
    !path.isAbsolute(relative)
  );
}

export async function resolveBlankImage(options: {
  style: string;
  color: string;
  view: string;
  blanksRootOverride?: string;
}): Promise<ResolvedBlankImage | null> {
  const { style, color, view } = options;
  if (!isBlankStyle(style) || !isBlankView(view)) {
    return null;
  }
  if (!colorsForBlankStyle(style).includes(color as TeeColor)) {
    return null;
  }

  const blanksRoot = resolveBlanksRoot(options.blanksRootOverride);
  const filePath = path.resolve(blanksRoot, style, color, `${view}.webp`);
  if (!isInsideDir(path.resolve(blanksRoot), filePath)) {
    return null;
  }
  if (!(await pathExists(filePath))) {
    return null;
  }

  const stat = await fs.stat(filePath);
  if (!stat.isFile()) {
    return null;
  }

  return {
    style,
    color: color as TeeColor,
    view,
    filePath,
    contentType: "image/webp",
  };
}

export async function readBlankImage(options: {
  style: string;
  color: string;
  view: string;
  blanksRootOverride?: string;
}): Promise<{ bytes: Buffer; contentType: string } | null> {
  const resolved = await resolveBlankImage(options);
  if (!resolved) {
    return null;
  }

  const bytes = await fs.readFile(resolved.filePath);
  return { bytes, contentType: resolved.contentType };
}

export { blankViewForPlacement };

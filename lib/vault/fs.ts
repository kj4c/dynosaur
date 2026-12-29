import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

export async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/** Write bytes via a temp file in the same directory, then rename into place. */
export async function writeFileAtomic(
  targetPath: string,
  data: string | NodeJS.ArrayBufferView,
): Promise<void> {
  const dir = path.dirname(targetPath);
  const tmpPath = path.join(
    dir,
    `.${path.basename(targetPath)}.${process.pid}.${Date.now()}.${Math.random()
      .toString(16)
      .slice(2)}.tmp`,
  );

  try {
    await fs.writeFile(tmpPath, data);
    await fs.rename(tmpPath, targetPath);
  } catch (error) {
    await fs.rm(tmpPath, { force: true });
    throw error;
  }
}

export async function copyFileAtomic(
  sourcePath: string,
  targetPath: string,
): Promise<void> {
  const bytes = await fs.readFile(sourcePath);
  await writeFileAtomic(targetPath, bytes);
}

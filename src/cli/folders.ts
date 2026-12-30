import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { findFolder, FOLDER } from "../apps/load.js";

export function folder(wanted?: string): string | null {
  const dir = wanted ? resolve(wanted) : findFolder(process.cwd());
  return dir && existsSync(dir) ? dir : null;
}

export function folderHere(wanted?: string): string {
  const dir = folder(wanted);
  if (!dir) throw new Error(`There is no ${wanted ?? FOLDER} folder here`);
  return dir;
}

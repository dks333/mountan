import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadProject, type LoadedApp, type Project } from "../apps/load.js";
import { short } from "./say.js";

const TYPES = "declare const view: string;\nexport default view;\n";

const written = new WeakSet<LoadedApp>();

export function writeApps(dir: string, { apps }: Project): string[] {
  const dist = join(dir, "dist");
  if (!apps.length) return [];
  mkdirSync(dist, { recursive: true });

  const put = (name: string, text: string) => {
    const file = join(dist, name);
    if (!existsSync(file) || readFileSync(file, "utf8") !== text)
      writeFileSync(file, text);
    return short(file);
  };

  put("package.json", '{ "type": "module" }\n');
  return apps.flatMap((app) => {
    const { name, view } = app;
    if (!view) return [];
    const file = join(dist, `${name}.js`);
    if (written.has(app) && existsSync(file)) return short(file);
    written.add(app);
    put(`${name}.d.ts`, TYPES);
    return put(`${name}.js`, `export default ${JSON.stringify(view.html)};\n`);
  });
}

export const writeViews = async (dir: string) =>
  writeApps(dir, await loadProject(dir));

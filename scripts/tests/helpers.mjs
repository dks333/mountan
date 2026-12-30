import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright";

export const CLI = resolve("dist/cli.js");

export const tmp = () => mkdtempSync(join(tmpdir(), "mountan-"));

export function folder(files, root = tmp()) {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

export function product(files, type = "module") {
  const root = folder({
    "package.json": JSON.stringify({ name: "@corp/product", type }),
    ...files,
  });
  const packages = join(root, "node_modules");
  mkdirSync(packages);
  symlinkSync(resolve("."), join(packages, "mountan"), "junction");
  for (const name of ["react", "react-dom"])
    symlinkSync(
      resolve("node_modules", name),
      join(packages, name),
      "junction",
    );
  return root;
}

export const cli = (args, options = {}) =>
  execFileSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    ...options,
  });

export const dev = (cwd, ...args) => devAt(tmp(), cwd, ...args);

export async function devAt(home, cwd, ...args) {
  const child = spawn(process.execPath, [CLI, "dev", ...args], {
    cwd,
    env: {
      ...process.env,
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: join(home, ".config"),
    },
  });
  let out = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (part) => (out += part));

  const until = async (pattern, from = 0, most = 400) => {
    for (let tries = 0; tries < most; tries++) {
      const match = pattern.exec(out.slice(from));
      if (match) return match;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`Never saw ${pattern} in:\n${out}`);
  };

  const [, origin] = await until(/Preview\s+(\S+)/);
  return {
    home,
    origin,
    until,
    seen: () => out.length,
    info: async () => (await fetch(`${origin}/api/info`)).json(),
    stop: () => child.kill(),
  };
}

export const launch = () =>
  chromium.launch({
    channel: process.env.MOUNTAN_BROWSER ?? "chrome",
    args: ["--no-sandbox"],
  });

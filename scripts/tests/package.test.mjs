import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { test } from "vitest";

test("the packed SDK works in a project outside the workspace", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "mountan-consumer-"));
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }));

  const run = (cwd, ...args) =>
    execFileSync("pnpm", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });

  run(process.cwd(), "pack", "--pack-destination", dir);
  const archive = readdirSync(dir).find((file) => file.endsWith(".tgz"));
  assert.ok(archive);
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      packageManager: "pnpm@10.28.0",
    }),
  );
  run(dir, "add", "--prefer-offline", "./" + archive);
  const installed = join(dir, "node_modules/mountan");
  const files = readdirSync(installed, { recursive: true }).filter(
    (file) => !file.startsWith("node_modules"),
  );
  assert.deepEqual(
    readdirSync(installed)
      .filter((name) => name !== "node_modules")
      .sort(),
    [
      "LICENSE",
      "PROMPT.md",
      "dist",
      "examples",
      "guide",
      "package.json",
      "readme.md",
    ],
  );
  assert.deepEqual(readdirSync(join(installed, "examples/mcp-apps")).sort(), [
    "styles.css",
    "team-usage.tsx",
  ]);
  const { dependencies, license } = JSON.parse(
    readFileSync(join(installed, "package.json"), "utf8"),
  );
  assert.equal(license, "MIT");
  const notices = readFileSync(
    join(installed, "dist/THIRD_PARTY_NOTICES.txt"),
    "utf8",
  );
  for (const name of ["tailwindcss", "inter", "geist-mono", "react-dom", "zod"])
    assert.ok(notices.includes(`${name}@`), `${name} has no notice`);
  assert.deepEqual(Object.keys(dependencies), ["esbuild"]);
  assert.ok(statSync(join(dir, archive)).size < 460_000, "archive too large");
  for (const file of files) {
    assert.doesNotMatch(file, /\.map$/);
    if (!/\.([cm]?js|css|ts)$/.test(file)) continue;
    const text = readFileSync(join(installed, file), "utf8");
    assert.doesNotMatch(text, /[#@] sourceMappingURL=/, file);
    assert.ok(!text.includes(process.cwd()), file + " has local paths");
  }
  for (const file of files) {
    if (!file.endsWith(".md") || file.includes("node_modules/")) continue;
    const path = join(installed, file);
    for (const [, link] of readFileSync(path, "utf8").matchAll(
      /\]\(([^):#]+)(?:#[^)]*)?\)/g,
    )) {
      assert.ok(
        existsSync(resolve(dirname(path), link)),
        file + " links to missing " + link,
      );
    }
  }
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import assert from "node:assert/strict";
    import { defineApp } from "mountan";
    import { attachView } from "mountan/server";
    for (const fn of [defineApp, attachView])
      assert.equal(typeof fn, "function");
  `,
    ],
    { cwd: dir },
  );
  const product = join(dir, "product");
  mkdirSync(product);

  const cli = (...args) =>
    execFileSync(process.execPath, [join(installed, "dist/cli.js"), ...args], {
      cwd: product,
      encoding: "utf8",
    });

  run(dir, "add", "--prefer-offline", "react", "react-dom");
  assert.match(cli("dev", "--example", "--check"), /team-usage: nothing wrong/);
  assert.match(cli("build"), /team-usage\.js/);
  assert.match(cli("dev", "--prompt"), /guide\/1-recommend\.md/);
});

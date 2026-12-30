import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import { extension } from "../bundle.js";
import { entryIn, links, writeEntry } from "../agents.js";

const url = "http://127.0.0.1:4311/mcp";

test("connecting keeps the other servers and settings, and disconnecting takes out only its own", () => {
  const file = join(mkdtempSync(join(tmpdir(), "mountan-")), "new", "mcp.json");
  writeEntry(file, { url });
  assert.deepEqual(entryIn(file), { url });
  const mine = { theme: "dark", mcpServers: { mine: { command: "x" } } };
  writeFileSync(file, JSON.stringify(mine));
  writeEntry(file, { url });
  assert.deepEqual(entryIn(file), { url });
  writeEntry(file, undefined);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), mine);
});

test("a linked config stays a link", () => {
  const dir = mkdtempSync(join(tmpdir(), "mountan-"));
  const [link, file] = [join(dir, "mcp.json"), join(dir, "real.json")];
  writeFileSync(file, "{}");
  symlinkSync(file, link);
  writeEntry(link, { url });
  assert.ok(lstatSync(link).isSymbolicLink());
  assert.deepEqual(entryIn(file), { url });
});

test("a config that does not parse is left alone", () => {
  const file = join(mkdtempSync(join(tmpdir(), "mountan-")), "mcp.json");
  writeFileSync(file, "{ broken");
  assert.throws(() => {
    writeEntry(file, { url });
  }, /not valid JSON/);
  assert.equal(readFileSync(file, "utf8"), "{ broken");
});

test("links carry the whole message", () => {
  const text = 'Why 100% & "more"?\n\nUse get_team #1 é';
  for (const [link, name] of [
    [links.codex(text), "prompt"],
    [links.claude(text), "q"],
    [links.cursor(text), "text"],
  ])
    assert.equal(new URL(link).searchParams.get(name), text);
  const install = new URL(links.cursorInstall(url)).searchParams.get("config");
  assert.deepEqual(
    JSON.parse(Buffer.from(install ?? "", "base64").toString("utf8")),
    { url },
  );
});

test("the extension for Claude is a valid archive with the bridge inside", () => {
  const file = join(mkdtempSync(join(tmpdir(), "mountan-")), "a.mcpb");
  writeFileSync(file, extension("mountan-preview", "// é bridge"));

  const read = (name: string) =>
    execFileSync("unzip", ["-p", file, name], { encoding: "utf8" });

  execFileSync("unzip", ["-t", file]);
  assert.equal(read("bridge.mjs"), "// é bridge");
  const { server } = JSON.parse(read("manifest.json")) as {
    server: { entry_point: string };
  };
  assert.equal(server.entry_point, "bridge.mjs");
});

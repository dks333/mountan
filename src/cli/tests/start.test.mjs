import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterAll, test } from "vitest";
import { cli } from "../../../scripts/tests/helpers.mjs";

const dir = mkdtempSync(join(tmpdir(), "mountan-start-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("dev --prompt prints one prompt whose guide files all exist", () => {
  const out = cli(["dev", "--prompt"]);
  const guide = /`guide` folder is (.*)\. To run/.exec(out)[1];
  const named = [...out.matchAll(/`guide\/([\w.-]+)`/g)].map((m) => m[1]);
  assert.ok(named.length >= 3);
  for (const f of named) assert.ok(existsSync(join(guide, f)), f);
});

test(
  "dev --claude hands the same prompt to the agent, and explains a missing one",
  { skip: process.platform === "win32" },
  () => {
    const seen = join(dir, "seen.txt");
    writeFileSync(
      join(dir, "claude"),
      `#!/bin/sh\nprintf '%s' "$1" > "${seen}"\n`,
    );
    chmodSync(join(dir, "claude"), 0o755);
    cli(["dev", "--claude"], {
      env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}` },
    });
    assert.equal(
      readFileSync(seen, "utf8"),
      cli(["dev", "--prompt"]).trimEnd(),
    );
    assert.throws(
      () =>
        cli(["dev", "--codex"], {
          env: {
            ...process.env,
            PATH: `${dir}${delimiter}/usr/bin${delimiter}/bin`,
          },
        }),
      /Could not start "codex"|ENOENT/,
    );
  },
);

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import {
  cli,
  dev,
  devAt,
  folder,
  tmp,
} from "../../../scripts/tests/helpers.mjs";

const running = [];
afterAll(() => running.forEach((one) => one.stop()));

async function open(cwd, ...args) {
  const one = await dev(cwd, ...args);
  running.push(one);
  return one;
}

test("dev without a folder says how to start, and --example starts from one", async () => {
  const cwd = tmp();
  assert.throws(
    () => cli(["dev"], { cwd }),
    (error) => /no mcp-apps folder/.test(error.stderr),
  );
  const { info, until } = await open(cwd, "--example");
  await until(/For your server: .*team-usage\.js/);
  const { apps, error } = await info();
  assert.equal(error, null);
  assert.deepEqual(
    apps.map(({ name, tool }) => [name, tool]),
    [["team-usage", "get_team_usage"]],
  );
  assert.deepEqual(apps[0].findings, []);
  assert.ok(existsSync(join(cwd, "mcp-apps/dist/team-usage.js")));
});

test("saving a file reloads, a mistake keeps the last good version, and a new file becomes an app", async () => {
  const cwd = tmp();
  const { info, until, seen } = await open(cwd, "--example");
  const file = join(cwd, "mcp-apps/team-usage.tsx");
  const good = readFileSync(file, "utf8");

  const save = async (text, pattern, to = file) => {
    const from = seen();
    writeFileSync(to, text);
    await until(pattern, from);
    return info();
  };

  const renamed = good.replace('title: "Team usage"', 'title: "Changed"');
  assert.equal((await save(renamed, /Reloaded/)).apps[0].title, "Changed");
  const broken = await save(renamed.replace("tool:", "tol:"), /tol/);
  assert.match(broken.error, /tol/);
  assert.equal(broken.apps[0].title, "Changed");
  const fixed = await save(good, /Reloaded/);
  assert.equal(fixed.error, null);
  const other = good.replace("get_team_usage", "get_other");
  const added = await save(other, /Reloaded/, join(cwd, "mcp-apps/other.tsx"));
  assert.deepEqual(added.apps.map(({ name }) => name).sort(), [
    "other",
    "team-usage",
  ]);
});

test("an app that does not build is named, and the others open", async () => {
  const code = (more) => `import { defineApp } from "mountan";${more}
export const app = defineApp({ title: "A", tool: "get_a" });
export default () => null;`;

  const cwd = tmp();
  folder(
    {
      "mcp-apps/bad.tsx": code('import "../src/part";'),
      "mcp-apps/good.tsx": code(""),
      "src/part.ts": 'import "./gone";',
    },
    cwd,
  );
  const { origin, info, until, seen } = await open(cwd);
  assert.equal((await fetch(`${origin}/view/good`)).status, 200);
  assert.equal((await fetch(`${origin}/view/bad`)).status, 500);
  await until(/For your server: .*good\.js/);
  const { error, apps } = await info();
  assert.match(error, /gone/);
  assert.deepEqual(
    apps.map(({ name }) => name),
    ["bad", "good"],
  );
  assert.ok(!existsSync(join(cwd, "mcp-apps/dist/bad.js")));
  const { result } = await (
    await fetch(`${origin}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "resources/list" }),
    })
  ).json();
  assert.equal(result.resources.length, 1);
  let from = seen();
  writeFileSync(
    join(cwd, "mcp-apps/good.tsx"),
    code("").replace('"A"', '"Good"'),
  );
  await until(/Reloaded[^]*gone/, from);
  assert.equal((await info()).apps[1].title, "Good");
  from = seen();
  writeFileSync(join(cwd, "src/part.ts"), "");
  await until(/Reloaded/, from);
  assert.equal((await info()).error, null);
  assert.equal((await fetch(`${origin}/view/bad`)).status, 200);
});

test("dev opens before there is an app, and --check needs one", async () => {
  const cwd = tmp();
  mkdirSync(join(cwd, "mcp-apps"));
  const { info } = await open(cwd);
  assert.deepEqual((await info()).apps, []);
  for (const args of [["dev", "--check"], ["build"]])
    assert.throws(
      () => cli(args, { cwd }),
      (error) => /no apps/i.test(error.stderr),
    );
});

test("dev says when it already runs, and what another run left behind does not stop it", async () => {
  const [cwd, home] = [tmp(), tmp()];
  mkdirSync(join(cwd, "mcp-apps"));
  const dir = join(realpathSync(cwd), "mcp-apps");
  const id = createHash("sha256").update(dir).digest("hex").slice(0, 16);
  const lock = join(home, ".mountan", `dev-${id}.json`);

  const again = async () => {
    const one = await devAt(home, cwd);
    running.push(one);
    return one;
  };

  const first = await again();
  const second = await again();
  await second.until(/Already running/);
  assert.equal(second.origin, first.origin);
  const other = await open(tmp(), "--example");
  first.stop();
  await expect.poll(() => existsSync(lock)).toBe(false);
  for (const left of [
    "{ broken",
    JSON.stringify({ pid: 1, origin: other.origin }),
  ]) {
    writeFileSync(lock, left);
    const next = await again();
    assert.notEqual(next.origin, other.origin);
    assert.equal(JSON.parse(readFileSync(lock, "utf8")).origin, next.origin);
    next.stop();
    await expect.poll(() => existsSync(lock)).toBe(false);
  }
});

test("an unknown option is named without a stack trace", () => {
  assert.throws(
    () => cli(["dev", "--nope"]),
    ({ status, stderr }) =>
      status === 1 &&
      /^Error: .*--nope/.test(stderr) &&
      !/\n\s+at /.test(stderr),
  );
});

test("only the preview page on this computer can change files", async () => {
  const { origin, until } = await open(tmp(), "--example");

  const ask = (headers, app = "team-usage") =>
    new Promise((done, fail) => {
      const body = JSON.stringify({ do: "log", app, text: "hello\u001b]0;" });
      request(
        `${origin}/api/do`,
        {
          method: "POST",
          headers: { "content-type": "text/plain", ...headers },
        },
        (res) => {
          res.resume();
          done(res.statusCode);
        },
      )
        .on("error", fail)
        .end(body);
    });

  const type = { "content-type": "application/json" };
  assert.equal(await ask({}), 403);
  assert.equal(await ask({ ...type, origin: "https://evil.example" }), 403);
  assert.equal(await ask({ ...type, host: "evil.example" }), 403);
  assert.equal(await ask({ ...type, origin }), 200);
  await until(/team-usage: hello]0;/);
  assert.equal(await ask({ ...type, origin }, "none"), 400);
  const crossSite = { headers: { "sec-fetch-site": "cross-site" } };
  assert.equal((await fetch(`${origin}/api/agents`, crossSite)).status, 403);
  const page = await fetch(origin);
  assert.match(
    page.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
  const info = await fetch(`${origin}/api/info`);
  assert.equal(info.headers.get("cross-origin-resource-policy"), "same-origin");
  for (const path of ["/healthz", "/api/info", "/api/agents", "/none", "/mcp"])
    assert.match(
      (await fetch(origin + path)).headers.get("content-security-policy") ?? "",
      /^default-src 'none'/,
      path,
    );
  const outside = await fetch(`${origin}/assets/..%2f..%2fcli.js`);
  assert.equal(outside.status, 404);
  const view = await fetch(`${origin}/view/team-usage`);
  assert.match(
    view.headers.get("content-security-policy"),
    /worker-src 'none'.*connect-src 'none'.*sandbox allow-scripts allow-same-origin$/,
  );
});

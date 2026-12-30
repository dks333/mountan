import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { afterAll, beforeAll, test } from "vitest";
import { dev, tmp } from "../../../scripts/tests/helpers.mjs";

let preview;
beforeAll(async () => {
  preview = await dev(tmp(), "--example");
});
afterAll(() => preview?.stop());

const http = () =>
  new StreamableHTTPClientTransport(new URL(`${preview.origin}/mcp/codex`));

const stdio = () =>
  new StdioClientTransport({
    command: process.execPath,
    args: [resolve("dist/bridge.js")],
    env: { ...process.env, HOME: preview.home, USERPROFILE: preview.home },
  });

for (const [name, transport, caller] of [
  ["over HTTP", http, "codex"],
  ["through the bridge", stdio, "claude"],
])
  test(`an AI tool gets the app with its sample data, ${name}`, async (t) => {
    const client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(transport());
    t.onTestFinished(() => client.close());
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map((tool) => tool.name),
      ["get_team_usage", "set_team_limit"],
    );
    assert.equal(tools[0].inputSchema.properties.team.type, "string");
    assert.deepEqual(tools[1]._meta.ui.visibility, ["app"]);
    const { uri } = (await client.listResources()).resources[0];
    assert.equal(tools[0]._meta.ui.resourceUri, uri);
    const [page] = (await client.readResource({ uri })).contents;
    assert.equal(page.mimeType, "text/html;profile=mcp-app");
    assert.match(page.text, /mountan-boot/);
    const old = uri.replace(/-[0-9a-f]{12}\.html$/, "-000000000000.html");
    const [again] = (await client.readResource({ uri: old })).contents;
    assert.equal(again.uri, old);

    const before = (await preview.info()).opened;
    const shown = await client.callTool({
      name: "get_team_usage",
      arguments: { team: "design" },
    });
    assert.equal(shown.structuredContent.limit, 800);
    assert.deepEqual((await preview.info()).opened, {
      ...before,
      [caller]: { app: "team-usage", times: 1 },
    });
    const changed = await client.callTool({
      name: "set_team_limit",
      arguments: { limit: 900 },
    });
    assert.equal(changed.structuredContent.limit, 900);
    await assert.rejects(client.callTool({ name: "nope", arguments: {} }));
  });

test("a website cannot reach the sample server or send messages", async () => {
  for (const path of ["/mcp", "/mcp/codex", "/api/send", "/api/remove"]) {
    const answer = await fetch(preview.origin + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
      },
      body: "{}",
    });
    assert.equal(answer.status, 403, path);
  }
  assert.equal((await fetch(`${preview.origin}/mcp`)).status, 405);
});

const eventually = async (check) => {
  for (let tries = 0; tries < 80; tries++) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail("It never happened");
};

test("the bridge starts without a preview, finds the one that runs, and Claude counts as connected only while it is there", async (t) => {
  const claude = async () =>
    (await (await fetch(`${preview.origin}/api/agents`)).json()).find(
      ({ id }) => id === "claude",
    ).connected;

  const pointer = join(preview.home, ".mountan/preview.json");
  mkdirSync(join(preview.home, ".config/Claude"), { recursive: true });
  await eventually(async () => !(await claude()));
  rmSync(pointer);
  let changes = 0;
  const client = new Client({ name: "test", version: "1.0.0" });
  client.setNotificationHandler(
    "notifications/tools/list_changed",
    () => void changes++,
  );
  await client.connect(stdio());
  t.onTestFinished(() => client.close());
  assert.deepEqual((await client.listTools()).tools, []);
  assert.equal(await claude(), false);
  writeFileSync(pointer, JSON.stringify({ url: `${preview.origin}/mcp` }));
  await eventually(claude);
  assert.equal(changes, 1);
  assert.equal((await client.listTools()).tools[0].name, "get_team_usage");
  await client.close();
  await eventually(async () => !(await claude()));
});

import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { afterAll, beforeAll, test } from "vitest";
import { cli } from "../../scripts/tests/helpers.mjs";

const client = new Client({ name: "test", version: "1" });

beforeAll(async () => {
  cli(["build", "--dir", "examples/mcp-apps"]);
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ["--import", "tsx", "examples/server.ts"],
    }),
  );
});
afterAll(() => client.close());

test("the example server offers four tools with a view, and what the views call", async () => {
  const { tools } = await client.listTools();
  const shown = tools.filter((tool) => tool._meta?.ui);
  assert.equal(shown.length, 4);
  for (const { name, _meta } of shown) {
    const { contents } = await client.readResource({
      uri: _meta.ui.resourceUri,
    });
    assert.equal(contents[0].mimeType, "text/html;profile=mcp-app");
    assert.ok(contents[0].text.includes(`"tool":"${name}"`), name);
  }
});

test("a change that a view makes is there the next time", async () => {
  const call = async (name, args) =>
    (await client.callTool({ name, arguments: args })).structuredContent;

  await call("set_team_limit", { team: "design", limit: 1300 });
  assert.equal((await call("get_team_usage", { team: "design" })).limit, 1300);
  await call("plan_sprint", { now: ["A-20"] });
  const { issues } = await call("get_sprint", {});
  assert.deepEqual(
    issues.filter(({ lane }) => lane === "now").map(({ id }) => id),
    ["A-20"],
  );
  assert.equal((await call("get_failed_requests", {})).points.length, 12);
  assert.equal((await call("publish_changes", { ids: ["cta"] })).published, 1);
  assert.deepEqual((await call("get_changes", {})).changes, []);
});

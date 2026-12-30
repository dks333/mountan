import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
import { build } from "esbuild";
import ts from "typescript";
import { test } from "vitest";
import { z } from "zod";
import { cli, product } from "../../../scripts/tests/helpers.mjs";
import { attachView } from "../attach.js";

const app = (title) => `{
  title: "${title}",
  tool: "get_usage",
  examples: { One: { data: { used: 3 } } },
}`;

const component = (title, props = "") => `import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { Used } from "./parts/used";

export const app = defineApp(${app(title)});

export default function Usage() {
  const { data } = useSession();
  return <App><Title /><Used n={data.used${props}} /></App>;
}`;

const apps = {
  "mcp-apps/parts/used.jsx":
    "export const Used = ({ n }) => <p>{n} used-by-the-team</p>;",
  "mcp-apps/in-tsx.tsx": component("In tsx", " as number"),
  "mcp-apps/in-jsx.jsx": component("In jsx"),
  "mcp-apps/in-js.js": component("In js"),
  "mcp-apps/in-ts.ts": `import { createElement } from "react";
import { defineApp } from "mountan";
import { Used } from "./parts/used";

export const app = defineApp(${app("In ts")});
export default (): unknown => createElement(Used, { n: 3 });`,
};

test("a view in any file type is bundled into a module that a server can import", async () => {
  const cwd = product(apps);
  cli(["build"], { cwd });
  const dist = join(cwd, "mcp-apps/dist");
  const names = ["in-js", "in-jsx", "in-ts", "in-tsx"];
  assert.deepEqual(
    readdirSync(dist).sort(),
    [...names.flatMap((n) => [`${n}.d.ts`, `${n}.js`]), "package.json"].sort(),
  );
  for (const name of names) {
    const { default: view } = await import(
      pathToFileURL(join(dist, `${name}.js`)).href
    );
    assert.match(view, /used-by-the-team/, name);
  }
});

test("a view reaches the clients of an own server with the right address", async () => {
  const cwd = product(apps);
  assert.match(cli(["build"], { cwd }), /in-tsx\.js/);
  const dist = join(cwd, "mcp-apps/dist");
  const { default: view } = await import(
    pathToFileURL(join(dist, "in-tsx.js")).href
  );
  const server = new McpServer({ name: "theirs", version: "1.0.0" });
  server.registerTool(
    "get_team_usage",
    {
      ...attachView(server, view),
      description: "Team usage",
      inputSchema: z.object({ team: z.string() }),
    },
    async ({ team }) => ({
      content: [{ type: "text", text: team }],
      structuredContent: { team },
    }),
  );
  const client = new Client({ name: "test", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  const uri = tools[0]._meta.ui.resourceUri;
  assert.match(uri, /^ui:\/\/[\w-]+\/in-tsx-[0-9a-f]{12}\.html$/);
  const { contents } = await client.readResource({ uri });
  assert.equal(contents[0].mimeType, "text/html;profile=mcp-app");
  assert.equal(contents[0].text, view);
  assert.deepEqual(contents[0]._meta.ui.csp, {
    connectDomains: [],
    resourceDomains: [],
  });
  await client.close();
  assert.throws(() => attachView(server, "<p>Hi</p>"), /mountan build/);
});

const use = `const seen = [];
const { _meta } = attachView({ registerResource: (...a) => seen.push(a) }, usage);
console.log(seen.length, _meta.ui.resourceUri);`;

const server = `import { attachView } from "mountan/server";
import usage from "../mcp-apps/dist/in-jsx.js";
${use}`;

const answer = /^1 ui:\/\/product\/in-jsx-/;

const run = (cwd, file) =>
  execFileSync(process.execPath, [file], { cwd, encoding: "utf8" });

const compile = (cwd, file, module, resolution) => {
  const program = ts.createProgram([join(cwd, file)], {
    strict: true,
    module,
    moduleResolution: resolution,
    target: ts.ScriptTarget.ES2023,
    esModuleInterop: true,
    rootDir: join(cwd, "src"),
    outDir: join(cwd, "build"),
    types: ["node"],
    typeRoots: [resolve("node_modules/@types")],
    skipLibCheck: true,
  });
  const { diagnostics } = program.emit();
  return [...ts.getPreEmitDiagnostics(program), ...diagnostics].map((d) =>
    ts.flattenDiagnosticMessageText(d.messageText, " "),
  );
};

const typed = server.replace("const seen = []", "const seen: unknown[][] = []");

test("the server can be JavaScript or TypeScript, as ES modules or CommonJS", async () => {
  const esm = product({
    ...apps,
    "src/plain.js": server,
    "src/server.ts": typed,
    "src/typo.ts": typed.replace("in-jsx.js", "in-jsxx.js"),
  });
  cli(["build"], { cwd: esm });
  assert.match(run(esm, "src/plain.js"), answer);
  const node = [ts.ModuleKind.NodeNext, ts.ModuleResolutionKind.NodeNext];
  assert.deepEqual(compile(esm, "src/server.ts", ...node), []);
  assert.match(run(esm, "build/server.js"), answer);
  assert.match(compile(esm, "src/typo.ts", ...node)[0], /in-jsxx\.js/);

  const cjs = product(
    {
      ...apps,
      "src/plain.js": `const { attachView } = require("mountan/server");
const usage = require("../mcp-apps/dist/in-jsx.js").default;
${use}`,
      "src/server.ts": typed,
    },
    "commonjs",
  );
  cli(["build"], { cwd: cjs });
  assert.match(run(cjs, "src/plain.js"), answer);
  assert.deepEqual(compile(cjs, "src/server.ts", ...node), []);
  assert.match(run(cjs, "build/server.js"), answer);

  const { outputFiles } = await build({
    entryPoints: [join(esm, "src/server.ts")],
    bundle: true,
    write: false,
    format: "esm",
    platform: "neutral",
    logLevel: "silent",
  });
  assert.doesNotMatch(outputFiles[0].text, /node:fs|^import /m);
});

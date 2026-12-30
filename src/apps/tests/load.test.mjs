import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { folder, tmp } from "../../../scripts/tests/helpers.mjs";
import { findFolder, loadProject, projectLoader } from "../load.js";

const VIEW = (more = "") => `import { defineApp } from "mountan";
import { App, Title } from "mountan/react";
export const app = defineApp({ title: "Usage", tool: "get_usage", ${more} });
export default function Usage() { return <App><Title />in-the-view</App>; }`;

const EXAMPLE = `examples: { One: { data: { owner: "Only In The Preview" } } }`;

const named = async (dir) =>
  Object.fromEntries(
    (await loadProject(dir)).apps.map((app) => [app.name, app]),
  );

test("each file with an app is one app; parts, tests and plain modules are left alone", async () => {
  const dir = folder({
    "view.tsx": VIEW(),
    "in-js.js": VIEW(),
    "parts/part.tsx": "export default () => null",
    "helper.ts": "export const x = 1; export default x;",
    "view.test.tsx": VIEW(),
    "nested/index.jsx": VIEW(),
    "dist/old.js": VIEW(),
  });
  const apps = await named(dir);
  expect(Object.keys(apps).sort()).toEqual(["in-js", "nested", "view"]);
  for (const {
    view: { html },
  } of Object.values(apps))
    expect(html).toMatch(/in-the-view/);
});

test("apps can be in folders, which do not change their names", async () => {
  const dir = folder({
    "billing/eu/view.tsx": VIEW(),
    "billing/plan/index.tsx": VIEW(),
    "components/button.tsx": "export default () => null",
  });
  symlinkSync(dir, join(dir, "billing/loop"), "junction");
  const { apps } = await loadProject(dir);
  expect(apps.map(({ name, folder }) => `${folder}/${name}`).sort()).toEqual([
    "billing/eu/view",
    "billing/plan",
  ]);
  folder({ "view.tsx": VIEW() }, dir);
  await expect(loadProject(dir)).rejects.toThrow(
    /called "view": billing\/eu\/view\.tsx and view\.tsx/,
  );
});

test("the example stays out of the view, also through a symlink", async () => {
  const root = tmp();
  const original = folder(
    { "view.tsx": VIEW(EXAMPLE) },
    join(root, "original"),
  );
  symlinkSync(original, join(root, "linked"), "junction");
  for (const dir of [original, join(root, "linked")]) {
    const { view } = await named(dir);
    expect(view.examples.One.data.owner).toBe("Only In The Preview");
    expect(view.view.html).not.toMatch(/Only In|get_usage",examples/);
    expect(view.view.html).toMatch(/"skeleton":/);
  }
});

test("the address of a view changes with its code and its domains", async () => {
  const uriOf = async (code) => {
    const root = folder({
      "package.json": '{ "name": "@corp/My shop" }',
      "mcp-apps/view.tsx": code,
    });
    const { view } = await named(join(root, "mcp-apps"));
    return /"uri":"([^"]+)"/.exec(view.view.html)[1];
  };

  const first = await uriOf(VIEW());
  expect(first).toMatch(/^ui:\/\/my-shop\/view-[0-9a-f]{12}\.html$/);
  expect(await uriOf(VIEW())).toBe(first);
  expect(await uriOf(VIEW().replace("in-the-view", "changed"))).not.toBe(first);
  expect(
    await uriOf(VIEW(`csp: { connectDomains: ["https://api.example.com"] }`)),
  ).not.toBe(first);
});

test("Tailwind reads components outside the folder of the stylesheet, but not what was built", async () => {
  const root = folder({
    "package.json": "{}",
    "src/styles/index.css": '@import "tailwindcss";',
    "src/components/plot.tsx":
      'export default () => <p className="aspect-video">Plot</p>;',
    "mcp-apps/view.tsx": `import "../src/styles/index.css"; import "../src/components/plot"; ${VIEW()}`,
    "mcp-apps/dist/view.js": 'export default "<p class=\\"columns-7\\">";',
  });
  symlinkSync(resolve("node_modules"), join(root, "node_modules"), "junction");
  const { view } = await named(join(root, "mcp-apps"));
  expect(view.view.html).toMatch(/\.aspect-video\{/);
  expect(view.view.html).not.toMatch(/\.columns-7\{/);
});

test("in a monorepo, the folder is found and shared packages and path aliases work", async () => {
  const root = folder({
    "packages/ui/package.json": `{ "name": "@corp/ui", "main": "index.tsx" }`,
    "packages/ui/index.tsx": `import "./ui.css"; export const Button = () => <button className="corp">Shared</button>;`,
    "packages/ui/ui.css": ".corp{color:rebeccapurple}",
    "packages/lib/tax.ts": "export const tax = (n: number) => n * 0.19;",
    "packages/mcp-apps/tsconfig.json": `{ "compilerOptions": { "paths": { "@lib/*": ["../lib/*"] } } }`,
    "packages/mcp-apps/view.tsx": `import { Button } from "@corp/ui"; import { tax } from "@lib/tax"; import { defineApp } from "mountan";
export const app = defineApp({ title: "V", tool: "get_v" });
export default () => <p>{tax(100)}<Button /></p>;`,
  });
  mkdirSync(join(root, "node_modules/@corp"), { recursive: true });
  symlinkSync(
    join(root, "packages/ui"),
    join(root, "node_modules/@corp/ui"),
    "junction",
  );
  const dir = join(root, "packages/mcp-apps");
  expect(findFolder(root)).toBe(dir);
  expect(findFolder(dir)).toBe(dir);
  const { apps, files } = await loadProject(dir);
  expect(apps[0].view.html).toMatch(/Shared/);
  expect(apps[0].view.html).toMatch(/rebeccapurple|#639/);
  expect(files().some((file) => file.endsWith("packages/ui/index.tsx"))).toBe(
    true,
  );
});

test("a library that only runs in a browser can be used", async () => {
  const { view } = await named(
    folder({
      "node_modules/drawing/package.json": `{ "name": "drawing", "type": "module", "main": "index.js" }`,
      "node_modules/drawing/index.js": `const size = window.innerWidth; document.title = "x"; export class Drawing extends window.HTMLElement {} export const draw = () => "drawn-" + size;`,
      "view.tsx": `import { draw } from "drawing"; ${VIEW(EXAMPLE).replace("in-the-view", "{draw()}")}`,
    }),
  );
  expect(view.title).toBe("Usage");
  expect(view.examples.One.data.owner).toBe("Only In The Preview");
  expect(view.view.html).toMatch(/drawn-/);
  expect(view.view.parts.map(({ name }) => name)).toContain("drawing");
});

test("files next to the code are bundled: fonts, wasm, text and addresses", async () => {
  const bytes = (n) => Buffer.from([0, 255, 254, n, 200, 201]);

  const { view } = await named(
    folder({
      "fonts.css": `@font-face { font-family: "A"; font-weight: 600; src: url("a.woff2") format("woff2"), url("a.ttf") format("truetype") } p { font-family: A }`,
      "a.woff2": bytes(1),
      "a.ttf": bytes(2),
      "add.wasm": bytes(4),
      "note.md": "# text-of-the-note",
      "photo.png": bytes(3),
      "view.tsx": `import "./fonts.css"; import wasm from "./add.wasm"; import note from "./note.md?raw"; import photo from "./photo.png?url";
export const all = [wasm, note, photo, new URL("./photo.png", import.meta.url).href]; ${VIEW()}
globalThis.all = all;`,
    }),
  );

  const base64 = (n) => bytes(n).toString("base64");

  expect(view.view.html).toContain(`["A","${base64(1)}",{"weight":"600"}]`);
  expect(view.view.html).not.toContain("@font-face");
  expect(view.view.html).not.toContain(base64(2));
  expect(view.view.html).toContain(`application/wasm;base64,${base64(4)}`);
  expect(view.view.html).toContain("text-of-the-note");
  expect(view.view.html).toContain(`image/png;base64,${base64(3)}`);
  expect(view.view.blobs).toBe(false);
  expect(view.view.html).not.toContain('"blob:"');
});

test.each([
  `new Worker(new URL("./count.ts", import.meta.url))`,
  `new Count()`,
])(
  "a worker is bundled, and the AI tool is asked to allow it: %s",
  async (start) => {
    const { view } = await named(
      folder({
        "count.ts": `import { step } from "./step"; postMessage(step as number);`,
        "step.ts": `export const step = "from-the-worker";`,
        "view.tsx": `import Count from "./count?worker"; export const start = () => ${start}; ${VIEW()} globalThis.start = start;`,
      }),
    );
    expect(view.view.html).toContain("from-the-worker");
    expect(view.view.blobs).toBe(true);
    expect(view.view.html).toMatch(/"resourceDomains":\["blob:"\]/);
  },
);

test("a file that is not there is named", async () => {
  const code = `const url = new URL("./gone.png", import.meta.url); ${VIEW()}`;
  await expect(loadProject(folder({ "view.tsx": code }))).rejects.toThrow(
    /Could not find "\.\/gone\.png"/,
  );
});

test.each([
  ["export default () => null", /view\.tsx has a component but no app/],
  [
    `export const app = { title: "A", tool: "a" };`,
    /view\.tsx has an app but no component/,
  ],
  [VIEW("sources: {}"), /view: .*sources/],
  [VIEW(`csp: { connectDomains: ["example.com"] }`), /Use https:\/\//],
])("mistakes are explained: %#", async (code, message) => {
  await expect(loadProject(folder({ "view.tsx": code }))).rejects.toThrow(
    message,
  );
});

test("loading again only builds the apps whose files changed", async () => {
  const code = (title) => `import { defineApp } from "mountan";
import { word } from "./${title}-word";
import "./${title}.css";
export const app = defineApp({ title: "${title}", tool: "${title}", examples: { One: {} } });
export default function App() { return <p>{word}</p>; }`;

  const dir = folder({
    "a.tsx": code("a"),
    "a-word.ts": 'export const word = "first";',
    "a.css": "p { color: red }",
    "b.tsx": code("b"),
    "b-word.ts": 'export const word = "other";',
    "b.css": "p { color: blue }",
  });
  const load = projectLoader(dir);
  await new Promise((done) => setTimeout(done, 20));
  const [a, b] = (await load()).apps;
  await Promise.all([a.build(), b.build()]);
  const again = (await load()).apps;
  expect(again[0]).toBe(a);
  expect(again[1]).toBe(b);

  for (const [file, text] of [
    ["a-word.ts", 'export const word = "second word";'],
    ["a.css", "p { color: rebeccapurple }"],
  ]) {
    writeFileSync(join(dir, file), text);
    await new Promise((done) => setTimeout(done, 20));
    const { apps } = await load();
    expect(apps[0].view.html).toContain(
      file === "a.css" ? "#639" : "second word",
    );
    expect(apps[1]).toBe(b);
  }

  rmSync(join(dir, "b.tsx"));
  expect((await load()).apps.map(({ name }) => name)).toEqual(["a"]);
});

test("plain settings are read without running the code; computed ones still work", async () => {
  const code = (examples) => `import { defineApp } from "mountan";
globalThis.ran = (globalThis.ran ?? 0) + 1;
const rows = [1, 2];
export const app = defineApp({
  title: "It's plain",
  tool: "get_it",
  examples: { One: { data: ${examples} } },
});
export default () => null;`;

  const load = async (data) =>
    (await projectLoader(folder({ "view.tsx": code(data) }))()).apps[0];

  delete globalThis.ran;
  const plain = await load("{ rows: [1, 2], 'a-b': null }");
  expect(plain.title).toBe("It's plain");
  expect(plain.examples.One.data).toEqual({ rows: [1, 2], "a-b": null });
  expect(globalThis.ran).toBeUndefined();
  const computed = await load("{ rows, sum: 1 + 2 }");
  expect(computed.examples.One.data).toEqual({ rows: [1, 2], sum: 3 });
  expect(globalThis.ran).toBe(1);
  const later = await projectLoader(
    folder({
      "view.tsx": `${code("{}")}\napp.examples = { Two: {} };`,
    }),
  )();
  expect(Object.keys(later.apps[0].examples)).toEqual(["Two"]);
});

test("the first load builds nothing; a later one builds again what was opened", async () => {
  const dir = folder({ "a.tsx": VIEW(), "b.tsx": VIEW(), "c.tsx": VIEW() });
  const load = projectLoader(dir);
  await new Promise((done) => setTimeout(done, 20));
  const [a, b, c] = (await load()).apps;
  expect([a.view, b.view, c.view]).toEqual([null, null, null]);
  expect((await a.build()).html).toContain("in-the-view");
  expect(a.view).toBe(await a.build());

  for (const name of ["a", "b"])
    writeFileSync(
      join(dir, `${name}.tsx`),
      VIEW().replace("in-the-view", "changed"),
    );
  await new Promise((done) => setTimeout(done, 20));
  const next = (await load()).apps;
  expect(next[0].view.html).toContain("changed");
  expect(next[1].view).toBeNull();
  expect((await next[1].build()).html).toContain("changed");
  expect(next[2]).toBe(c);

  writeFileSync(join(dir, "b.tsx"), `import "./gone"; ${VIEW()}`);
  await expect(load()).rejects.toThrow(/gone/);
});

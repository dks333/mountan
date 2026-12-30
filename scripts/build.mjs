import {
  chmodSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import process from "node:process";
import { relative } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { build } from "esbuild";
import { build as buildPreview } from "vite";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
process.env.NODE_ENV = "production";
rmSync("dist", { recursive: true, force: true });

const englishOnly = {
  name: "english-only",
  setup(b) {
    b.onLoad({ filter: /[\\/]zod[\\/]v4[\\/]locales[\\/]index\.js$/ }, () => ({
      contents: 'export { default as en } from "./en.js";',
    }));
  },
};

const shared = {
  bundle: true,
  format: "esm",
  minify: true,
  sourcemap: false,
  legalComments: "none",
  logLevel: "warning",
  metafile: true,
  outdir: "dist",
  plugins: [englishOnly],
};

const [cli, bridge, server, view, preview] = await Promise.all([
  build({
    ...shared,
    entryPoints: { cli: "src/cli/index.ts" },
    platform: "node",
    target: "node22",
    external: ["esbuild"],
    banner: {
      js: '#!/usr/bin/env node\nimport{createRequire as __cr}from"node:module";const require=__cr(import.meta.url);',
    },
  }),
  build({
    ...shared,
    entryPoints: { bridge: "src/cli/bridge.ts" },
    platform: "node",
    target: "node20",
  }),
  build({
    ...shared,
    entryPoints: { define: "src/define.ts", server: "src/server/attach.ts" },
    platform: "neutral",
    target: "es2022",
  }),
  build({
    ...shared,
    entryPoints: { react: "src/view/react.tsx" },
    platform: "browser",
    target: "es2022",
    jsx: "automatic",
    external: ["react"],
    loader: { ".css": "text" },
    define: { "process.env.NODE_ENV": '"production"' },
  }),
  buildPreview({ configFile: "src/preview/vite.config.ts", logLevel: "warn" }),
]);
chmodSync("dist/cli.js", 0o755);

const bundled = new Set([
  "node_modules/tailwindcss/index.css",
  ...[cli, bridge, server, view].flatMap(({ metafile }) =>
    Object.values(metafile.outputs).flatMap(({ inputs }) =>
      Object.entries(inputs)
        .filter(([, { bytesInOutput }]) => bytesInOutput)
        .map(([file]) => file),
    ),
  ),
  ...preview.output.flatMap((output) =>
    output.type === "chunk"
      ? Object.keys(output.modules).map((file) => relative(".", file))
      : output.originalFileNames.map((file) =>
          file.replace(/^.*?(?=node_modules)/, ""),
        ),
  ),
]);
const notices = new Map();
for (const input of bundled) {
  const [folder] =
    /^.*node_modules\/(?:@[^/]+\/)?[^/]+(?=\/)/.exec(input) ?? [];
  if (!folder) continue;
  const { name, version, license } = JSON.parse(
    readFileSync(`${folder}/package.json`, "utf8"),
  );
  const file = readdirSync(folder).find((f) => /^licen[cs]e/i.test(f));
  const text = file
    ? readFileSync(`${folder}/${file}`, "utf8").trim()
    : `License: ${license}`;
  notices.set(text, (notices.get(text) ?? new Set()).add(`${name}@${version}`));
}
writeFileSync(
  "dist/THIRD_PARTY_NOTICES.txt",
  [...notices]
    .map(([text, names]) => `${[...names].sort().join(", ")}\n\n${text}\n`)
    .sort()
    .join(`\n${"-".repeat(72)}\n\n`),
);

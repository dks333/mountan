import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const root = import.meta.dirname;
const configFile = join(root, "vite.config.ts");
const dist = join(root, "../dist-landing");
const server = join(root, "../node_modules/.landing");

await build({ configFile, logLevel: "warn" });
await build({
  configFile,
  logLevel: "warn",
  build: { ssr: "prerender.tsx", outDir: server, emptyOutDir: true },
});

const { render } = await import(
  pathToFileURL(join(server, "prerender.js")).href
);
rmSync(server, { recursive: true });

const file = join(dist, "index.html");
const font = readdirSync(join(dist, "assets")).find((name) =>
  /^geist-(?!mono).*\.woff2$/.test(name),
);
const html = readFileSync(file, "utf8")
  .replace("<!--page-->", () => render())
  .replace(
    "<!--font-->",
    `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin />`,
  );
if (!font || html.includes("<!--page-->") || html.includes("<!--font-->"))
  throw new Error("The page or its font is missing from the built HTML.");
writeFileSync(file, html);

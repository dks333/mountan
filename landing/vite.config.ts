import { resolve } from "node:path";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { loadProject } from "../src/apps/load.js";

const APPS = "virtual:apps";

const examples = (): Plugin => ({
  name: "examples",
  resolveId: (id) => (id === APPS ? `\0${APPS}` : undefined),
  async load(id) {
    if (id !== `\0${APPS}`) return undefined;
    const { apps } = await loadProject(
      resolve(import.meta.dirname, "mcp-apps"),
    );
    const entries = apps.map(({ name, title, tool, examples, view }) => {
      const file = this.emitFile({
        type: "asset",
        name: `${name}.txt`,
        source: view.html,
      });
      return `{ ...${JSON.stringify({ name, title, tool, examples })}, view: import.meta.ROLLUP_FILE_URL_${file} }`;
    });
    return `export default [${entries.join(",")}];`;
  },
});

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwind(), examples()],
  build: {
    outDir: "../dist-landing",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    modulePreload: false,
    assetsInlineLimit: 0,
  },
});

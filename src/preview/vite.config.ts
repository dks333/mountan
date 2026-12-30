import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import subsetFont from "subset-font";
import { defineConfig, type Plugin } from "vite";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) =>
    String.fromCodePoint(from + i),
  ).join("");

const TEXT = `${range(0x20, 0x7e)}${range(0xa0, 0xff)}–—‘’“”…`;

const smallFonts: Plugin = {
  name: "small-fonts",
  async generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== "asset" || !file.fileName.endsWith(".woff2")) continue;
      file.source = await subsetFont(Buffer.from(file.source), TEXT, {
        targetFormat: "woff2",
        ...(file.fileName.includes("wght")
          ? { variationAxes: { wght: { min: 400, max: 600 } } }
          : {}),
      });
    }
  },
};

export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  plugins: [react(), tailwind(), smallFonts],
  build: {
    outDir: "../../dist/preview",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    modulePreload: false,
    chunkSizeWarningLimit: 800,
  },
});

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { OnLoadResult, Plugin } from "esbuild";

export const sass = (
  appsDir: string,
  uses: (files: string[]) => void,
): Plugin => ({
  name: "sass",
  setup(b) {
    b.onLoad({ filter: /\.s[ac]ss$/ }, async ({ path }) => {
      let compiler: any;
      for (const d of [dirname(path), appsDir])
        for (const name of ["sass", "sass-embedded"])
          if (!compiler)
            try {
              compiler = createRequire(join(d, "_.js"))(name);
            } catch {}
      if (!compiler)
        return {
          errors: [
            {
              text: "This file needs Sass, which is not installed here. Run: npm install -D sass",
            },
          ],
        };
      const { css, loadedUrls } = compiler.compile(path, {
        importers: [new compiler.NodePackageImporter(dirname(path))],
        silenceDeprecations: ["import"],
      });
      uses(
        (loadedUrls as URL[])
          .filter(({ protocol }) => protocol === "file:")
          .map((url) => fileURLToPath(url)),
      );
      return {
        contents: css,
        loader: /\.module\./.test(path) ? "local-css" : "css",
        resolveDir: dirname(path),
      };
    });
  },
});

const V4 = /@import\s+["']tailwindcss/;
const V3 = /@tailwind\s+(base|components|utilities)/;

const packageRoot = (from: string): string => {
  const up = (dir: string): string =>
    existsSync(join(dir, "package.json"))
      ? dir
      : dirname(dir) === dir
        ? from
        : up(dirname(dir));

  return up(from);
};

type Compiled = Pick<OnLoadResult, "contents" | "errors">;

async function compile(
  appsDir: string,
  path: string,
): Promise<Compiled | null> {
  const css = readFileSync(path, "utf8");
  if (!V4.test(css) && !V3.test(css)) return null;
  const base = dirname(path);
  const froms = [appsDir, base].map((d) => createRequire(join(d, "_.js")));

  const find = (name: string, via: string[] = []): string | null => {
    for (const r of froms)
      for (const through of [null, ...via]) {
        try {
          return (through ? createRequire(r.resolve(through)) : r).resolve(
            name,
          );
        } catch {}
      }
    return null;
  };

  const load = async (p: string) => {
    const m = await import(pathToFileURL(p).href);
    return m.default && Object.keys(m).length <= 2
      ? { ...m, ...m.default, default: m.default }
      : m;
  };

  if (V4.test(css)) {
    const via = [
      "@tailwindcss/postcss",
      "@tailwindcss/vite",
      "@tailwindcss/cli/package.json",
    ];
    const [node, oxide] = [
      find("@tailwindcss/node", via),
      find("@tailwindcss/oxide", via),
    ];
    if (!node || !oxide)
      return {
        errors: [
          {
            text: "This file uses Tailwind 4, which is not installed here. Run: npm install -D tailwindcss @tailwindcss/postcss",
          },
        ],
      };
    const { compile: start } = await load(node);
    const { Scanner } = await load(oxide);
    const c = await start(css, { base, onDependency() {} });
    const auto =
      c.root === "none"
        ? []
        : c.root
          ? [{ ...c.root, negated: false }]
          : [...new Set([appsDir, packageRoot(base)])].map((dir) => ({
              base: dir,
              pattern: "**/*",
              negated: false,
            }));
    const built = {
      base: join(appsDir, "dist"),
      pattern: "**/*",
      negated: true,
    };
    const scanner = new Scanner({ sources: [...auto, ...c.sources, built] });
    return {
      contents: c.build(scanner.scan()),
    };
  }
  const tw = find("tailwindcss");
  const postcss = find("postcss", ["tailwindcss"]);
  if (!tw || !postcss)
    return {
      errors: [
        {
          text: "This file uses Tailwind 3, which is not installed here. Run: npm install -D tailwindcss postcss",
        },
      ],
    };

  const up = (d: string): string | null =>
    ["js", "cjs", "mjs", "ts"]
      .map((x) => join(d, `tailwind.config.${x}`))
      .find(existsSync) ?? (dirname(d) === d ? null : up(dirname(d)));

  const config = up(base) ?? up(appsDir);
  const own = config ? createRequire(tw)("tailwindcss/loadConfig")(config) : {};
  const files = Array.isArray(own.content)
    ? own.content
    : (own.content?.files ?? []);
  const plugin = createRequire(tw)(tw)({
    ...own,
    content: [
      ...files,
      `${appsDir}/**/*.{ts,tsx,js,jsx}`,
      `!${appsDir}/dist/**`,
    ],
  });
  const out = await createRequire(postcss)(postcss)([plugin]).process(css, {
    from: path,
  });
  return { contents: out.css };
}

export type Styles = (path: string) => Promise<Compiled | null>;

export function tailwindIn(appsDir: string): Styles {
  const made = new Map<string, Promise<Compiled | null>>();
  return (path) => {
    const had = made.get(path) ?? compile(appsDir, path);
    made.set(path, had);
    return had;
  };
}

export const tailwind = (
  styles: Styles,
  uses: (path: string, css: Compiled["contents"]) => void,
): Plugin => ({
  name: "tailwind",
  setup(b) {
    b.onLoad({ filter: /\.css$/ }, async ({ path }) => {
      const made = await styles(path);
      if (!made) return;
      uses(path, made.contents);
      return { ...made, loader: "css", resolveDir: dirname(path) };
    });
  },
});

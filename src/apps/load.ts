import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type BuildOptions, type Metafile, type Plugin } from "esbuild";
import { sass, tailwind, tailwindIn, type Styles } from "./css.js";
import { files, fontsApart, loaders, SUFFIX, withFiles } from "./files.js";
import { NotPlain, Reader } from "./literal.js";
import { renderPage } from "./page.js";
import { parseApp, type App } from "./schema.js";
import { skeletonOf } from "./skeleton.js";

export const FOLDER = "mcp-apps";

export type Part = { name: string; bytes: number };

export type View = { html: string; parts: Part[]; blobs: boolean };

type Source = { name: string; file: string; folder: string };

export type LoadedApp = App &
  Source & {
    view: View | null;
    build: () => Promise<View>;
  };

export type Project = {
  name: string;
  apps: LoadedApp[];
  files: () => string[];
};

const here = dirname(fileURLToPath(import.meta.url));
const own = createRequire(import.meta.url);
const HINT = "export const app = defineApp({ ... })";
const EXPORTS_APP = /(?:^|;)\s*export\s+const\s+app\b/m;
const EXPORTS_DEFAULT = /(?:^|;)\s*export\s+(?:default\b|\{[^}]*\bdefault\b)/m;
const CODE = [".tsx", ".jsx", ".ts", ".js"];
const quote = JSON.stringify;

const isFolder = (path: string) =>
  existsSync(path) && statSync(path).isDirectory();

export function findFolder(cwd: string): string | null {
  if (basename(cwd) === FOLDER) return cwd;
  if (isFolder(join(cwd, FOLDER))) return join(cwd, FOLDER);
  const found = ["apps", "packages", "services", "libs"].flatMap((group) => {
    if (!isFolder(join(cwd, group))) return [];
    return readdirSync(join(cwd, group))
      .map((entry) =>
        entry === FOLDER
          ? join(cwd, group, entry)
          : join(cwd, group, entry, FOLDER),
      )
      .filter(isFolder);
  });
  if (found.length > 1)
    throw new Error(
      `Found more than one ${FOLDER} folder. Pick one with --dir:\n${found.map((f) => `  ${relative(cwd, f)}`).join("\n")}`,
    );
  if (found[0]) return found[0];
  for (let at = dirname(cwd); at !== dirname(at); at = dirname(at)) {
    if (basename(at) === FOLDER) return at;
    if (isFolder(join(at, FOLDER))) return join(at, FOLDER);
  }
  return null;
}

function nameOf(dir: string): string {
  let name = basename(basename(dir) === FOLDER ? dirname(dir) : dir);
  for (let at = dir; at !== dirname(at); at = dirname(at)) {
    const file = join(at, "package.json");
    if (!existsSync(file)) continue;
    const { name: given } = JSON.parse(readFileSync(file, "utf8")) as {
      name?: unknown;
    };
    if (typeof given === "string") name = given;
    break;
  }
  return (
    name
      .toLowerCase()
      .replace(/^@[^/]*\//, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "apps"
  );
}

const partsOf = ({ outputs }: Metafile): Part[] => {
  const sizes = new Map<string, number>();
  for (const { inputs } of Object.values(outputs))
    for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
      const name =
        /(?:.*[\\/])?node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(
          file,
        )?.[1] ?? "your code";
      sizes.set(name, (sizes.get(name) ?? 0) + bytesInOutput);
    }
  return [...sizes]
    .map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes);
};

const SKIPPED = /^(\.|(node_modules|dist)$)/;

function discover(dir: string) {
  const sources: Source[] = [];
  const seen = new Set<string>();

  const add = (file: string, name: string, folder: string) => {
    if (!CODE.includes(extname(file))) return;
    if (/\.(d|test|spec|stories)$/.test(name)) return;
    const code = readFileSync(file, "utf8");
    if (EXPORTS_APP.test(code)) {
      if (!EXPORTS_DEFAULT.test(code))
        throw new Error(
          `${relative(dir, file)} has an app but no component. Add: export default function App() { ... }`,
        );
      sources.push({ name, file, folder });
    } else if (!folder && EXPORTS_DEFAULT.test(code) && file.endsWith("x"))
      throw new Error(
        `${basename(file)} has a component but no app. Add: ${HINT}, or move it to components/ if it is only a part`,
      );
  };

  const walk = (folder: string) => {
    const at = join(dir, folder);
    const real = realpathSync(at);
    if (seen.has(real)) return;
    seen.add(real);
    const entries = readdirSync(at).filter((e) => !SKIPPED.test(e));
    for (const entry of entries.sort()) {
      const path = join(at, entry);
      if (!isFolder(path)) {
        add(path, basename(entry, extname(entry)), folder);
        continue;
      }
      const index = CODE.map((ext) => join(path, `index${ext}`)).find(
        (file) =>
          existsSync(file) && EXPORTS_APP.test(readFileSync(file, "utf8")),
      );
      if (index) add(index, entry, folder);
      else walk(folder ? `${folder}/${entry}` : entry);
    }
  };

  walk("");
  for (const { name, file } of sources) {
    const same = sources.filter((s) => s.name === name);
    if (same.length > 1)
      throw new Error(
        `Two apps are called "${name}": ${same.map((s) => relative(dir, s.file)).join(" and ")}. Rename one, also when they are in different folders`,
      );
    if (!/^[\w-]+$/.test(name))
      throw new Error(
        `${relative(dir, file)}: name the file with letters, numbers and dashes`,
      );
  }
  return sources;
}

const reactFrom = (dir: string): Plugin => ({
  name: "react",
  setup(b) {
    b.onResolve({ filter: /^react(-dom)?(\/|$)/ }, async (a) => {
      if (a.pluginData === "react") return;
      for (const resolveDir of [dir, here]) {
        const found = await b.resolve(a.path, {
          kind: a.kind,
          resolveDir,
          pluginData: "react",
        });
        if (!found.errors.length) return found;
      }
      return {
        errors: [
          {
            text: `Could not find "${a.path}". Run: npm install react react-dom`,
          },
        ],
      };
    });
  },
});

const stub = (filter: RegExp, contents: string): Plugin => ({
  name: `stub-${filter}`,
  setup(b) {
    const namespace = `stub-${filter}`;
    b.onResolve({ filter }, () => ({ path: "stub", namespace }));
    b.onLoad({ filter: /.*/, namespace }, () => ({ contents }));
  },
});

const define = stub(/^mountan$/, "export const defineApp = (app) => app;");

const viewLibrary: Plugin = {
  name: "view-library",
  setup(b) {
    b.onResolve({ filter: /^mountan\/react$/ }, () => ({
      path: own.resolve("mountan/react"),
    }));
  },
};

const inputsOf = (dir: string, { inputs }: Metafile) =>
  Object.keys(inputs)
    .map((f) => f.replace(/^mountan-\w+:/, ""))
    .filter((f) => !/node_modules|^stub-|^mountan-|^<stdin>/.test(f))
    .map((f) => resolve(dir, f))
    .filter((f) => existsSync(f));

const STAND_IN = `const target = function () {};
const refuse = () => { throw new Error("stand-in"); };
const get = (_, key) =>
  key === Symbol.toPrimitive || key === Symbol.iterator ? refuse
  : key === "prototype" ? target.prototype
  : key === "then" || key === "__esModule" ? undefined
  : standIn;
const parent = new Proxy({}, { get });
const standIn = new Proxy(target, { get, set: () => true, apply: () => standIn, construct: () => standIn, getPrototypeOf: () => parent });
module.exports = standIn;`;

const packages = (mode: "used" | "none"): Plugin => ({
  name: "packages",
  setup(b) {
    b.onResolve({ filter: /^[^./]/ }, async (a) => {
      if (a.pluginData || a.kind === "entry-point") return;
      const found = await b.resolve(a.path, {
        kind: a.kind,
        importer: a.importer,
        resolveDir: a.resolveDir,
        pluginData: "packages",
      });
      if (found.errors.length || found.namespace !== "file") return found;
      if (mode === "none" && /[\\/]node_modules[\\/]/.test(found.path))
        return { path: "stand-in", namespace: "stub-package" };
      return { ...found, sideEffects: false };
    });
    b.onLoad({ filter: /.*/, namespace: "stub-package" }, () => ({
      contents: STAND_IN,
    }));
  },
});

const BROWSER = ["window", "self", "document", "navigator", "localStorage"];

async function evaluate(dir: string, sources: Source[], mode: "used" | "none") {
  const out = await build({
    stdin: {
      contents: sources
        .map((s, i) => `export { app as a${i} } from ${quote(s.file)};`)
        .join("\n"),
      resolveDir: dir,
    },
    bundle: true,
    write: false,
    metafile: true,
    format: "esm",
    platform: "node",
    jsx: "automatic",
    logLevel: "silent",
    absWorkingDir: dir,
    define: {
      "import.meta.url": quote(pathToFileURL(join(dir, "apps.js")).href),
      ...(mode === "none"
        ? Object.fromEntries(BROWSER.map((name) => [name, "__standIn"]))
        : {}),
    },
    banner: {
      js: `import { createRequire as __cr } from "node:module"; const require = __cr(${quote(join(dir, "apps.js"))});
const __standIn = ((module) => { ${STAND_IN} return module.exports; })({});`,
    },
    loader: {
      ".js": "jsx",
      ".css": "empty",
      ".module.css": "empty",
      ".scss": "empty",
      ".sass": "empty",
      ...Object.fromEntries(
        Object.keys(loaders).map((ext) => [ext, "empty"] as const),
      ),
    },
    plugins: [
      define,
      stub(
        /^mountan\/react$/,
        "module.exports = new Proxy({}, { get: () => () => ({}) });",
      ),
      stub(SUFFIX, ""),
      reactFrom(dir),
      packages(mode),
    ],
  });
  const [{ text }] = out.outputFiles;
  const module = (await import(
    `data:text/javascript;base64,${Buffer.from(text).toString("base64")}#${Date.now()}`
  )) as Record<string, unknown>;
  return {
    apps: sources.map((s, i) => parseApp(s.name, module[`a${i}`])),
    files: inputsOf(dir, out.metafile),
  };
}

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const { log, warn } = console;
  console.log = console.warn = () => undefined;
  try {
    return await run();
  } finally {
    Object.assign(console, { log, warn });
  }
}

const holdsCode = (value: unknown): boolean =>
  typeof value === "function" ||
  (typeof value === "object" &&
    value !== null &&
    Object.values(value).some(holdsCode));

const IMPORTS_DEFINE =
  /^\s*import\s*\{[^}]*\bdefineApp\b[^}]*\}\s*from\s*["']mountan["']/m;
const DEFINES = /^\s*export\s+const\s+app\s*=\s*defineApp\s*\(/gm;

const ENDS = /^\s*,?\s*\)\s*(;|\n|$)/;
const CHANGES = /(?<![\w$.\-"'`/])app\s*[.[,)]/;

function written(file: string): unknown {
  const code = readFileSync(file, "utf8");
  const [found, ...others] = code.matchAll(DEFINES);
  if (!found || others.length || !IMPORTS_DEFINE.test(code)) return undefined;
  try {
    const { from, to } = new Reader(code, found.index + found[0].length).body();
    const rest = code.slice(to);
    return ENDS.test(rest) && !CHANGES.test(rest)
      ? new Reader(code, from).value(to)
      : undefined;
  } catch (error) {
    if (error instanceof NotPlain) return undefined;
    throw error;
  }
}

async function definitions(dir: string, sources: Source[]) {
  const plain = sources.map(({ file }) => written(file));
  const computed = sources.filter((_, i) => plain[i] === undefined);
  const made = computed.length
    ? await evaluated(dir, computed)
    : { apps: [], files: [] };
  return sources.map((source, i) =>
    plain[i] === undefined
      ? { app: made.apps[computed.indexOf(source)], files: made.files }
      : { app: parseApp(source.name, plain[i]), files: [source.file] },
  );
}

async function evaluated(dir: string, sources: Source[]) {
  try {
    return await quietly(() => evaluate(dir, sources, "used"));
  } catch (error) {
    if ("errors" in Object(error)) throw error;
    const made = await evaluate(dir, sources, "none").catch(() => null);
    if (!made || holdsCode(made.apps)) throw error;
    return made;
  }
}

const BODY =
  ":where(body){margin:0;font:14px/1.5 var(--font-sans,ui-sans-serif,system-ui,sans-serif);color:var(--color-text-primary,inherit)}html,body{min-height:0!important}";

async function bundle(
  dir: string,
  file: string,
  styles: Styles,
  used: Set<string>,
) {
  const entry = realpathSync(file);
  const css = new Map<string, unknown>();

  const uses = (paths: string[]) => {
    for (const path of paths) used.add(path);
  };

  const options = (within: string[] = []) =>
    ({
      stdin: {
        contents: `import "mountan-fetch"; import { createRoot } from "react-dom/client"; import { createElement } from "react"; import View from ${quote(entry)};
document.head.prepend(Object.assign(document.createElement("style"), { textContent: ${quote(BODY)} }));
createRoot(document.getElementById("root")).render(createElement(View));`,
        resolveDir: dirname(file),
        loader: "js",
      },
      bundle: true,
      write: false,
      metafile: true,
      outdir: "/out",
      absWorkingDir: dir,
      format: "esm",
      platform: "browser",
      target: "es2022",
      minify: true,
      jsx: "automatic",
      loader: { ".js": "jsx", ...loaders },
      define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
      logLevel: "silent",
      plugins: [
        define,
        viewLibrary,
        reactFrom(dir),
        tailwind(styles, (path, made) => css.set(path, made)),
        sass(dir, uses),
        files(options, within, (made) => {
          uses(inputsOf(dir, made));
        }),
        {
          name: "source",
          setup(b) {
            b.onLoad({ filter: /\.[cm]?[jt]sx?$/ }, async ({ path }) => {
              if (!/[\\/]node_modules[\\/]/.test(path)) used.add(path);
              const code = readFileSync(path, "utf8");
              const mine =
                path === entry
                  ? code.replace(
                      /((?:^|;)\s*export\s+const\s+app\b[^=]*=\s*)(?=[\w{(])/m,
                      "$1false && ",
                    )
                  : code;
              const contents = await withFiles(b, path, mine);
              if (contents === code) return;
              const [, type] = /\.[cm]?([jt]sx?)$/.exec(path)!;
              return {
                contents,
                loader: type === "js" ? "jsx" : (type as "jsx" | "ts" | "tsx"),
              };
            });
          },
        },
      ],
    }) satisfies BuildOptions;

  const out = await build(options());

  const text = (ext: string) =>
    out.outputFiles.find((f) => f.path.endsWith(ext))?.text ?? "";

  uses(inputsOf(dir, out.metafile));
  const { css: sheet, script: fonts } = fontsApart(text(".css"));
  const script = text(".js");
  return {
    script:
      (sheet
        ? `document.head.appendChild(Object.assign(document.createElement("style"),{textContent:${quote(sheet)}}));`
        : "") +
      fonts +
      script,
    css,
    parts: partsOf(out.metafile),
    blobs: script.includes("createObjectURL"),
  };
}

type Kept = {
  app: LoadedApp;
  started: boolean;
  files: Map<string, string | null>;
  css: Map<string, unknown>;
};

function stampOf(file: string): string | null {
  const found = statSync(file, { throwIfNoEntry: false });
  return found ? `${found.mtimeMs} ${found.size}` : null;
}

const SETTINGS = [
  "package.json",
  "tsconfig.json",
  "jsconfig.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
];

function settingsFor(dir: string): string {
  const found: (string | null)[] = [];
  for (let at = dir; ; at = dirname(at)) {
    found.push(...SETTINGS.map((name) => stampOf(join(at, name))));
    if (at === dirname(at)) return found.join();
  }
}

async function isCurrent(kept: Kept, styles: Styles) {
  if (kept.started)
    try {
      await kept.app.build();
    } catch {
      return false;
    }
  const { files, css } = kept;
  for (const [file, stamp] of files)
    if (!stamp || stampOf(file) !== stamp) return false;
  for (const [path, before] of css)
    if ((await styles(path))?.contents !== before) return false;
  return true;
}

const stampBefore = (started: number) => (file: string) => {
  const { mtimeMs = Infinity } =
    statSync(file, { throwIfNoEntry: false }) ?? {};
  return [file, mtimeMs < started ? stampOf(file) : null] as const;
};

export function projectLoader(
  dir: string,
  onBuild: () => void = () => undefined,
): () => Promise<Project> {
  const kept = new Map<string, Kept>();
  let settings = "";
  let styles: Styles;

  function keep(
    project: string,
    app: App,
    source: Source,
    files: Kept["files"],
  ): Kept {
    let building: Promise<View> | undefined;

    const make = async () => {
      const started = Date.now();
      const used = new Set([resolve(source.file), realpathSync(source.file)]);
      const { script, parts, blobs, css } = await bundle(
        dir,
        source.file,
        styles,
        used,
      ).finally(() => {
        made.files = new Map([
          ...[...used].map(stampBefore(started)),
          ...made.files,
        ]);
        onBuild();
      });
      made.css = css;
      const skeleton =
        app.skeleton === false ? undefined : skeletonOf(app, script);
      const html = renderPage(
        project,
        source.name,
        app,
        script,
        blobs,
        skeleton,
      );
      return (made.app.view = { html, parts, blobs });
    };

    const made: Kept = {
      app: {
        ...app,
        ...source,
        view: null,
        build() {
          made.started = true;
          return (building ??= make());
        },
      },
      started: false,
      files,
      css: new Map(),
    };
    return made;
  }

  return async () => {
    const name = nameOf(dir);
    const sources = discover(dir);
    const now = settingsFor(dir);
    if (now !== settings) kept.clear();
    settings = now;
    const paths = new Set(sources.map(({ file }) => file));
    for (const file of kept.keys()) if (!paths.has(file)) kept.delete(file);

    styles = tailwindIn(dir);
    const current = await Promise.all(
      sources.map(async ({ file }) => {
        const had = kept.get(file);
        return !!had && (await isCurrent(had, styles));
      }),
    );
    const stale = sources.filter((_, i) => !current[i]);
    const stamp = stampBefore(Date.now());
    const defined = await definitions(dir, stale);

    await Promise.all(
      stale.map(async (source, i) => {
        const { app, files } = defined[i];
        const next = keep(name, app, source, new Map(files.map(stamp)));
        if (kept.get(source.file)?.app.view) await next.app.build();
        kept.set(source.file, next);
      }),
    );

    const loaded = sources.map(({ file }) => kept.get(file)!);
    return {
      name,
      apps: loaded.map(({ app }) => app),
      files: () => [...new Set(loaded.flatMap((k) => [...k.files.keys()]))],
    };
  };
}

export async function loadProject(dir: string) {
  const { apps, ...project } = await projectLoader(dir)();
  return {
    ...project,
    apps: await Promise.all(
      apps.map(async (app) => ({ ...app, view: await app.build() })),
    ),
  };
}

type BuildProblem = {
  text: string;
  location?: { file: string; line: number } | null;
};

export function explain(error: unknown): string {
  const { errors } = Object(error) as { errors?: BuildProblem[] };
  if (Array.isArray(errors) && errors[0]?.text)
    return errors
      .map(
        ({ location, text }) =>
          `${location ? `${location.file}:${location.line}: ` : ""}${text}`,
      )
      .join("\n");
  return error instanceof Error ? error.message : String(error);
}

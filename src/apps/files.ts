import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, relative, resolve } from "node:path";
import type {
  BuildOptions,
  Loader,
  Metafile,
  Plugin,
  PluginBuild,
} from "esbuild";

const TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".eot": "application/vnd.ms-fontobject",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wasm": "application/wasm",
  ".riv": "application/octet-stream",
  ".lottie": "application/octet-stream",
  ".glb": "model/gltf-binary",
  ".pdf": "application/pdf",
};

export const loaders = Object.fromEntries(
  Object.keys(TYPES).map((ext) => [ext, "dataurl"]),
) as Record<string, Loader>;

const addressOf = (path: string) =>
  `data:${TYPES[extname(path)] ?? "application/octet-stream"};base64,${readFileSync(path).toString("base64")}`;

const address = (path: string) => ({
  contents: `export default ${JSON.stringify(addressOf(path))};`,
});

const LOCAL_FETCH = `const fetchReal = globalThis.fetch;
const made = new Map();
const [create, revoke] = ["create", "revoke"].map((word) => word + "ObjectURL");
const { [create]: createReal, [revoke]: revokeReal } = URL;
URL[create] = (from) => {
  const url = createReal.call(URL, from);
  if (from instanceof Blob) made.set(url, from);
  return url;
};
URL[revoke] = (url) => {
  made.delete(url);
  revokeReal.call(URL, url);
};
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  const blob = made.get(url);
  if (blob) return new Response(blob);
  const data = /^data:([^,]*?)(;base64)?,(.*)$/s.exec(url);
  if (!data) return fetchReal(input, init);
  const [, type, base64, body] = data;
  const text = decodeURIComponent(body);
  return new Response(
    base64 ? Uint8Array.from(atob(text), (c) => c.charCodeAt(0)) : text,
    { headers: { "content-type": type || "text/plain" } },
  );
};`;

const URL_OF_FILE =
  /new\s+URL\(\s*(["'`])([^"'`$\n]+)\1\s*,\s*import\.meta\.url\s*,?\s*\)/g;

const FACE = /@font-face\s*\{[^}]*\}/g;
const SOURCE = /url\(\s*(["']?)[^"')]+\1\s*\)(\s*format\([^)]*\))?/g;

export function onlyWoff2(css: string): string {
  return css.replace(FACE, (face) => {
    if (!/\.woff2\b/.test(face) || face.includes("data:")) return face;
    return face.replace(/src\s*:\s*([^;}]+)/g, (_, value: string) => {
      const kept = [...value.matchAll(SOURCE)]
        .map(([source]) => source)
        .filter((source) => source.includes(".woff2"));
      return kept.length ? `src:${kept.join(",")}` : "";
    });
  });
}

const DATA_FONT =
  /src:\s*url\(["']?data:[^,"')]*;base64,([^"')]+)["']?\)[^;}]*/;

const camel = (name: string) =>
  name
    .replace(/^font-/, "")
    .replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

export function fontsApart(css: string): { css: string; script: string } {
  const faces: [family: string, data: string, rest: object][] = [];
  const rest = css.replace(FACE, (face) => {
    const data = DATA_FONT.exec(face)?.[1];
    if (!data) return face;
    const { family, ...more } = Object.fromEntries(
      face
        .replace(DATA_FONT, "")
        .replace(/^[^{]*\{|\}$/g, "")
        .split(";")
        .filter((line) => line.includes(":"))
        .map((line) => {
          const [name, ...value] = line.split(":");
          return [camel(name.trim()), value.join(":").trim()];
        }),
    ) as Record<string, string>;
    if (!family) return face;
    faces.push([family.replace(/^(["'])(.*)\1$/, "$2"), data, more]);
    return "";
  });
  if (!faces.length) return { css, script: "" };
  return {
    css: rest,
    script: `for(const [family,data,more] of ${JSON.stringify(faces)}){const face=new FontFace(family,Uint8Array.from(atob(data),(c)=>c.charCodeAt(0)),more);face.loaded.catch(()=>{});document.fonts.add(face)}`,
  };
}

export const SUFFIX = /\?(raw|url|inline|worker)(&(inline|url|module))?$/;

export async function withFiles(
  b: PluginBuild,
  path: string,
  code: string,
): Promise<string> {
  if (!code.includes("import.meta.url")) return code;
  const found = [...code.matchAll(URL_OF_FILE)];
  const imports: string[] = [];
  const names = new Map<string, string>();
  for (const [text, , wanted] of found) {
    if (names.has(text)) continue;
    const near = resolve(dirname(path), wanted);
    const file =
      existsSync(near) || /^\.|^[a-z]+:/.test(wanted)
        ? near
        : (
            await b.resolve(wanted, {
              kind: "import-statement",
              resolveDir: dirname(path),
              importer: path,
            })
          ).path;
    if (!file || !existsSync(file)) {
      const before = code.slice(0, code.indexOf(text));
      const line = before.slice(before.lastIndexOf("\n") + 1);
      if (/[\\/]node_modules[\\/]/.test(path) || /^\s*(\/\/|\/?\*)/.test(line))
        continue;
      throw new Error(
        `Could not find "${wanted}", which ${relative(process.cwd(), path)} uses`,
      );
    }
    const name = `__mountanFile${imports.length}`;
    const as = /\.[cm]?[jt]sx?$/.test(file) ? "script" : "url";
    imports.push(
      `import ${name} from ${JSON.stringify(`mountan-${as}:${file}`)};`,
    );
    names.set(text, `new URL(${name})`);
  }
  if (!imports.length) return code;
  return `${code.replace(URL_OF_FILE, (text) => names.get(text) ?? text)}\n${imports.join("\n")}`;
}

export const files = (
  options: (within: string[]) => BuildOptions,
  within: string[],
  uses: (made: Metafile) => void,
): Plugin => ({
  name: "files",
  setup(b) {
    const script = async (path: string) => {
      if (within.includes(path)) return "self.location.href";

      const run = (format: "iife" | "esm") =>
        b.esbuild.build({
          ...options([...within, path]),
          stdin: undefined,
          entryPoints: [path],
          format,
          metafile: true,
        });

      const out = path.endsWith(".mjs")
        ? await run("esm")
        : await run("iife").catch(() => run("esm"));
      if (out.metafile) uses(out.metafile);
      const text = out.outputFiles?.find((f) => !f.path.endsWith(".css"))?.text;
      return `URL.createObjectURL(new Blob([${JSON.stringify(text)}], { type: "text/javascript" }))`;
    };

    b.onResolve({ filter: SUFFIX }, async (a) => {
      const kind = SUFFIX.exec(a.path)![1];
      const found = await b.resolve(a.path.replace(SUFFIX, ""), {
        kind: a.kind,
        resolveDir: a.resolveDir,
        importer: a.importer,
      });
      if (found.errors.length) return { errors: found.errors };
      return { path: found.path, namespace: `mountan-${kind}` };
    });
    b.onResolve({ filter: /^mountan-(script|url):/ }, ({ path }) => {
      const [, namespace, file] = /^([^:]+):(.*)$/s.exec(path)!;
      return { path: file, namespace };
    });
    b.onResolve({ filter: /^mountan-fetch$/ }, ({ path }) => ({
      path,
      namespace: "mountan-fetch",
    }));
    b.onLoad({ filter: /.*/, namespace: "mountan-fetch" }, () => ({
      contents: LOCAL_FETCH,
    }));

    const text = (path: string) => ({
      contents: readFileSync(path, "utf8"),
      loader: "text" as const,
    });

    b.onLoad({ filter: /.*/, namespace: "mountan-raw" }, ({ path }) =>
      text(path),
    );
    b.onLoad({ filter: /.*/, namespace: "mountan-inline" }, ({ path }) =>
      path.endsWith(".css") ? text(path) : address(path),
    );
    b.onLoad({ filter: /.*/, namespace: "mountan-url" }, ({ path }) =>
      address(path),
    );
    b.onLoad(
      { filter: /.*/, namespace: "mountan-script" },
      async ({ path }) => ({
        contents: `export default ${await script(path)};`,
      }),
    );
    b.onLoad(
      { filter: /.*/, namespace: "mountan-worker" },
      async ({ path }) => ({
        contents: `const url = ${await script(path)};
export default function (options) { return new Worker(url, options); }`,
      }),
    );

    b.onLoad({ filter: /\.css$/ }, ({ path }) => {
      const css = readFileSync(path, "utf8");
      if (!css.includes("@font-face") || path.endsWith(".module.css")) return;
      return { contents: onlyWoff2(css), loader: "css" };
    });
  },
});

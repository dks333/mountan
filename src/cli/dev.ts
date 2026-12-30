import { createHash } from "node:crypto";
import { readFileSync, rmSync, statSync, watch, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { explain, projectLoader, type Project } from "../apps/load.js";
import { print } from "./check.js";
import { saveExample } from "./examples.js";
import { HOME, pointTo, put } from "./home.js";
import { openUrl } from "./open-url.js";
import { interactive, say, short } from "./say.js";
import { PreviewServer, type Tools } from "./server.js";
import { writeApps } from "./write.js";

const FIRST_PORT = 4311;
const PAUSE = 50;
const IGNORED = /(^|[\\/])(node_modules|\.git|dist)([\\/]|$)/;

async function listen(server: PreviewServer, wanted: string | undefined) {
  const first = Number(wanted ?? FIRST_PORT);
  for (let port = first; ; port++) {
    try {
      await server.listen(port);
      return;
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (code !== "EADDRINUSE" || wanted || port > first + 20) throw error;
    }
  }
}

async function openInEditor(file: string) {
  const { default: launch } = await import("launch-editor");
  await new Promise<void>((ok, no) => {
    setTimeout(ok, 700);
    launch(file, undefined, () => {
      no(
        new Error(
          `No editor was found. Set EDITOR, or open ${short(file)} yourself`,
        ),
      );
    });
  });
}

function toolsFor(current: () => Project, reloaded: () => Promise<void>) {
  const said = new Map<string, string>();

  const find = (name: string) =>
    current().apps.find((app) => app.name === name)!;

  const fileOf = (name: string) => find(name).file;

  const tools: Tools = {
    openFile: (app) => openInEditor(fileOf(app)),
    async saveExample(name, change) {
      const { file, examples } = find(name);
      const before = readFileSync(file, "utf8");
      const after = saveExample(before, examples, change);
      if (after === before) return;
      const done = reloaded();
      writeFileSync(file, after);
      say(`Saved the example ${change.name} in ${short(file)}`);
      await done;
    },
    report(report) {
      const key = JSON.stringify(report.findings);
      if (said.get(report.app) === key) return;
      said.set(report.app, key);
      print(report);
    },
    log(app, text) {
      const key = `${app}: ${text}`;
      if (said.has(key)) return;
      said.set(key, "");
      console.error(`[browser] ${key}`);
    },
  };
  return { tools, said };
}

type Lock = { pid: number; origin: string };

async function running(lock: string): Promise<Lock | null> {
  try {
    const other = JSON.parse(readFileSync(lock, "utf8")) as Lock;
    const answer = await fetch(`${other.origin}/healthz`, {
      signal: AbortSignal.timeout(1000),
    });
    const { pid } = (await answer.json()) as { pid?: number };
    return pid === other.pid ? other : null;
  } catch {
    return null;
  }
}

export async function dev(
  dir: string,
  options: { port: string | undefined; open: boolean },
) {
  const lock = join(
    HOME,
    `dev-${createHash("sha256").update(dir).digest("hex").slice(0, 16)}.json`,
  );
  const other = await running(lock);
  if (other) {
    say(
      `Already running for this folder.\n\nPreview  ${other.origin}\nTo stop it: kill ${other.pid}`,
    );
    return;
  }
  const begun = Date.now();
  const load = projectLoader(dir, () => {
    followParts();
  });
  let current = await load();
  const waiting = new Set<() => void>();

  const reloaded = () =>
    new Promise<void>((ok) => {
      waiting.add(ok);
      setTimeout(ok, 5000);
    });

  const { tools, said } = toolsFor(() => current, reloaded);
  const server = new PreviewServer(current, tools);
  await listen(server, options.port);
  pointTo(server.preview.url);
  const watched = new Set<string>();
  let timer: ReturnType<typeof setTimeout>;

  const follow = (path: string, recursive = false) => {
    if (watched.has(path)) return;
    watched.add(path);
    watch(path, { recursive }, (_, file) => {
      if (file && IGNORED.test(file)) return;
      clearTimeout(timer);
      timer = setTimeout(() => void reload(), PAUSE);
    });
  };

  const followParts = () => {
    const unseen = current
      .files()
      .filter(
        (file) =>
          relative(dir, file).startsWith("..") && !watched.has(dirname(file)),
      );
    try {
      for (const file of unseen) follow(dirname(file));
    } catch (error) {
      report(error);
    }
    const changed = unseen.some(
      (file) =>
        (statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0) > begun,
    );
    if (changed) void reload();
  };

  let busy = false;
  let again = false;
  let told = false;

  async function reload() {
    again = true;
    if (busy) return;
    busy = true;
    while (again) {
      again = false;
      await update();
    }
    busy = false;
  }

  async function buildRest() {
    const project = current;
    const rest = project.apps.filter((app) => !app.view);
    if (!rest.length) return;
    for (const app of rest) {
      try {
        await app.build();
      } catch (error) {
        if (project !== current) return;
        report(error);
      }
      if (project !== current) return;
    }
    server.notify();
    try {
      const files = writeApps(dir, project);
      if (files.length && !told) say(`For your server: ${files.join(", ")}`);
      told = true;
    } catch (error) {
      report(error);
    }
  }

  function report(error: unknown) {
    const text = explain(error);
    console.error(`\n${text}\n`);
    server.fail(text);
  }

  async function update() {
    const from = performance.now();
    const served = [...waiting];
    try {
      current = await load();
      said.clear();
      followParts();
      server.show(current);
      writeApps(dir, current);
      say(`Reloaded in ${Math.round(performance.now() - from)} ms`);
      void buildRest();
    } catch (error) {
      report(error);
    }
    for (const ok of served) {
      waiting.delete(ok);
      ok();
    }
  }

  follow(dir, true);
  followParts();
  const { origin } = server;
  put(lock, JSON.stringify({ pid: process.pid, origin }));

  const stop = () => {
    rmSync(lock, { force: true });
    process.exit(0);
  };

  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.once(signal, stop);
  say(
    `Preview  ${origin}\nApps     ${current.apps.map((app) => app.name).join(", ") || "none yet"}\n\nSave a file in ${short(dir)} and the page updates. Problems in the browser show up here too.${interactive ? "\nPress o to open the preview, q to stop." : ""}`,
  );
  void buildRest();
  if (!interactive) return;
  if (options.open && !process.env.CI && !process.env.SSH_CONNECTION)
    openUrl(origin);
  process.stdin
    .setRawMode(true)
    .resume()
    .on("data", (key) => {
      const pressed = String(key);
      if (pressed === "o") openUrl(origin);
      if (pressed === "q" || pressed === "\u0003") stop();
    });
}

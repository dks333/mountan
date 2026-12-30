import type { Finding } from "../cli/schemas.js";
import type { Mode } from "./address.js";
import { openView } from "./open-view.js";
import { messageOf, type App, type Sample } from "./project.js";
import { DEFAULT_SURFACE, type StateId } from "./surfaces.js";

export type Look = {
  name: string;
  state: StateId;
  theme: Mode;
  width: number;
};

export type Found = Finding & { where: string; looks: Look[] };

const LOOKS: Look[] = [
  { name: "", state: "normal", theme: "light", width: 720 },
  { name: "dark", state: "normal", theme: "dark", width: 720 },
  { name: "narrow", state: "normal", theme: "light", width: 360 },
  { name: "loading", state: "loading", theme: "light", width: 720 },
  { name: "no data", state: "empty", theme: "light", width: 720 },
  { name: "the tool fails", state: "error", theme: "light", width: 720 },
];
const PAGE = { light: "#ffffff", dark: "#181818" };

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export async function checkApp(
  app: App,
  sample: Sample,
): Promise<{ findings: Found[]; states: number }> {
  const { ok } = await fetch(app.view);
  if (!ok) throw new Error("The app could not be built");

  const found = new Map<string, { f: Finding; where: Look[] }>();

  const add = (f: Finding, where: Look) => {
    const k = f.id;
    const had = found.get(k);
    if (!had) found.set(k, { f, where: [where] });
    else if (!had.where.includes(where)) had.where.push(where);
  };

  const layer = document.createElement("div");
  layer.className =
    "pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-0";
  layer.ariaHidden = "true";
  layer.inert = true;
  document.body.append(layer);

  const look = async (l: Look) => {
    let size!: () => void;
    const sized = new Promise<void>((ok) => {
      size = ok;
    });
    const id = Math.random().toString(36).slice(2);
    let answer!: (f: Finding[]) => void;
    const answered = new Promise<Finding[]>((ok) => {
      answer = ok;
    });
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    frame.className = "absolute top-0 left-0";
    frame.style.width = `${l.width}px`;
    layer.append(frame);
    const over = new AbortController();
    try {
      await openView(frame, {
        app,
        sample,
        look: l.state,
        surface: DEFAULT_SURFACE,
        theme: () => l.theme,
        signal: over.signal,
        size: (px) => {
          frame.style.height = `${px}px`;
          size();
          if (px > 2000)
            add(
              {
                id: "tall",
                level: "warn",
                text: `${px.toLocaleString("en-US")} px tall. T3 Code cuts off everything after 2,000`,
              },
              l,
            );
        },
        message: (m) => {
          if (m.mountanError)
            add(
              {
                id: `crash ${m.mountanError}`,
                level: "error",
                text: `Crashes: ${m.mountanError}`,
              },
              l,
            );
          if (m.of === id) answer(m.mountanFindings ?? []);
        },
      });
      await Promise.race([sized, wait(4000)]);
      await wait(250);
      frame.contentWindow?.postMessage(
        { mountanInspect: id, page: PAGE[l.theme] },
        "*",
      );
      for (const f of await Promise.race([
        answered,
        wait(3000).then((): Finding[] => [
          {
            id: "stuck",
            level: "error",
            text: "Did not answer within three seconds",
          },
        ]),
      ]))
        add(f, l);
    } finally {
      over.abort();
      frame.remove();
    }
  };

  try {
    const queue = [...LOOKS];
    await Promise.all(
      [1, 2, 3].map(async () => {
        for (let l; (l = queue.shift());)
          await look(l).catch((error: unknown) => {
            const text = messageOf(error);
            add({ id: `open ${text}`, level: "error", text }, l);
          });
      }),
    );
  } finally {
    layer.remove();
  }
  return {
    states: LOOKS.length,
    findings: [...found.values()].map(({ f, where }) => ({
      ...f,
      ...(where.length === LOOKS.length
        ? { where: "everywhere", looks: [] }
        : {
            where: where.map((w) => w.name || "normal").join("; "),
            looks: where,
          }),
    })),
  };
}

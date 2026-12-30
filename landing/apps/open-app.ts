import { embed } from "../../src/preview/embed.js";
import {
  answered,
  answerTo,
  dataIn,
  failed,
} from "../../src/preview/sample.js";
import type { StateId, Surface } from "../../src/preview/surfaces.js";
import type { LandingApp } from "./find.js";

const views = new Map<string, Promise<string>>();

function load(url: string) {
  const known = views.get(url);
  if (known) return known;
  const view = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.text();
  });
  views.set(url, view);
  view.catch(() => views.delete(url));
  return view;
}

export type OpenOptions = {
  situation: StateId;
  surface: Surface | undefined;
  theme: () => "light" | "dark";
  signal: AbortSignal;
  size: (height: number) => void;
  ask: (text: string) => void;
  note: (text: string) => void;
};

export async function openApp(
  frame: HTMLIFrameElement,
  app: LandingApp,
  options: OpenOptions,
) {
  const { situation, surface, theme, signal, size, ask, note } = options;
  const example = Object.values(app.examples)[0];
  const html = await load(app.view);
  if (signal.aborted) return;
  const page = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const view = await embed({
    frame,
    view: page,
    result:
      situation === "loading"
        ? null
        : situation === "error"
          ? failed("503: Service unavailable")
          : answered(dataIn(situation, example)),
    args: example.args ?? {},
    theme,
    variables: surface?.variables && (() => surface.variables![theme()]),
    size: surface?.size,
    onSize: size,
    tool: (name, args) => answerTo(app, example, situation, name, args),
    log: (kind, text) => {
      if (kind === "App sent a message") ask(text);
      else note(`The agent now knows: ${text}`);
    },
  });

  const close = () => {
    URL.revokeObjectURL(page);
    void view.close();
  };

  if (signal.aborted) close();
  else signal.addEventListener("abort", close);
  return view.retheme;
}

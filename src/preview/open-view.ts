import type { Mode } from "./address.js";
import { embed } from "./embed.js";
import { act, type App, type Sample } from "./project.js";
import { answerTo, answered, dataIn, failed } from "./sample.js";
import type { StateId, Surface } from "./surfaces.js";
import type { Finding } from "../cli/schemas.js";

export type Note = {
  kind: string;
  text: string;
  bad: boolean;
  answer?: string;
};

export type Told = {
  mountanError?: string;
  mountanBlocked?: string;
  mountanLog?: string;
  mountanWheel?: WheelEventInit;
  mountanKey?: { key: string; down: boolean };
  mountanFindings?: Finding[];
  of?: string;
};

export type OpenOptions = {
  app: App;
  sample: Sample;
  look: StateId;
  surface: Surface;
  theme: () => Mode;
  signal: AbortSignal;
  log?: boolean;
  size: (height: number) => void;
  note?: (note: Note) => void;
  message?: (told: Told) => void;
};

function passOn(frame: HTMLIFrameElement, wheel: WheelEventInit) {
  const box = frame.getBoundingClientRect();
  const scale = box.width / frame.offsetWidth;
  frame.dispatchEvent(
    new WheelEvent("wheel", {
      ...wheel,
      clientX: box.left + (wheel.clientX ?? 0) * scale,
      clientY: box.top + (wheel.clientY ?? 0) * scale,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function pressOn({ key, down }: { key: string; down: boolean }) {
  if (!/^([-+=0 ]|Escape)$/.test(key)) return;
  document.body.dispatchEvent(
    new KeyboardEvent(down ? "keydown" : "keyup", {
      key,
      ctrlKey: /^[-+=0]$/.test(key),
      bubbles: true,
      cancelable: true,
    }),
  );
}

function listen(frame: HTMLIFrameElement, o: OpenOptions) {
  const note = (kind: string, text: string) => {
    o.note?.({ kind, text, bad: true });
  };

  addEventListener(
    "message",
    ({ source, data }) => {
      if (!data || source !== frame.contentWindow) return;
      const told = data as Told;
      const { mountanError: error, mountanBlocked: blocked } = told;
      o.message?.(told);
      if (error) note("The view crashed", error);
      if (blocked)
        note(
          "Blocked",
          `The AI tool's security rules stop this: ${blocked}. Allow it with csp in the app.`,
        );
      if (told.mountanWheel) passOn(frame, told.mountanWheel);
      if (told.mountanKey) pressOn(told.mountanKey);
      const text = error
        ? `crashed: ${error}`
        : blocked
          ? `blocked ${blocked}`
          : told.mountanLog;
      if (text && o.log)
        act({ do: "log", app: o.app.name, text }).catch(() => undefined);
    },
    { signal: o.signal },
  );
}

const otherOrigin = () => {
  const { protocol, hostname, port } = location;
  const other = hostname === "localhost" ? "127.0.0.1" : "localhost";
  return `${protocol}//${other}:${port}`;
};

export async function openView(frame: HTMLIFrameElement, o: OpenOptions) {
  const { app, look, surface } = o;
  const { name: exampleName, example } = o.sample;
  const known = {
    ...app,
    examples: { ...app.examples, [exampleName]: example },
  };
  const args = example.args ?? {};
  const result =
    look === "loading"
      ? null
      : look === "error"
        ? failed("503: Service unavailable")
        : answered(dataIn(look, example));
  listen(frame, o);
  const { variables, size } = surface;
  const view = await embed({
    frame,
    view: `${otherOrigin()}${app.view}`,
    result,
    args,
    theme: o.theme,
    size,
    variables: variables && (() => variables[o.theme()]),
    log: (kind, text) => {
      o.note?.({ kind, text, bad: false });
    },
    onSize: (px, clipped) => {
      o.size(px);
      frame.contentWindow?.postMessage({ mountanCanvas: true }, "*");
      if (clipped && size)
        o.note?.({
          kind: "Cut off",
          text: `${surface.name} shows ${size.min} to ${size.max.toLocaleString("en-US")} px. This view is taller, and the rest is not reachable.`,
          bad: true,
        });
    },
    tool: (name, given) => {
      const answer = answerTo(known, example, look, name, given);
      const text = answer.content.map((part) => part.text).join("\n");
      o.note?.({
        kind: `App called ${name}`,
        text: JSON.stringify(given, null, 2),
        bad: false,
        answer: text,
      });
      if (answer.isError && look !== "error")
        o.note?.({ kind: "No sample answer", text, bad: true });
      return answer;
    },
  });
  o.signal.addEventListener("abort", () => void view.close());
  return view;
}

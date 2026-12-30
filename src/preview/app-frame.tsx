import { cn } from "./ui/lib/cn.js";
import { useEffect, useRef, useState } from "react";
import { exampleOf, messageOf } from "./project.js";
import { useAddress } from "./address.js";
import { openView } from "./open-view.js";
import type { App } from "./project.js";
import type { StateId, Surface } from "./surfaces.js";
import type { OpeningEvent } from "./use-opening.js";

const heights = new Map<string, number>();

const PATIENCE = 400;

const LONGEST = 5000;

type FrameProps = {
  app: App;
  look: StateId;
  surface: Surface;
  log?: boolean;
  tell: (event: OpeningEvent) => void;
  onReady?: () => void;
};

export function AppFrame({
  app,
  look,
  surface,
  log = false,
  tell,
  onReady,
}: FrameProps) {
  const { theme } = useAddress();
  const last = `${app.name} ${look}`;
  const [height, setHeight] = useState(heights.get(last) ?? 160);
  const [wait, setWait] = useState<"short" | "long" | "over">("short");
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef({ theme, tell, onReady });
  const view = useRef<Awaited<ReturnType<typeof openView>>>(null);

  latest.current = { theme, tell, onReady };

  useEffect(() => {
    if (!frame.current) return;
    const over = new AbortController();
    const timer = setTimeout(() => {
      setWait((now) => (now === "short" ? "long" : now));
    }, PATIENCE);

    const send = (event: OpeningEvent) => {
      if (!over.signal.aborted) latest.current.tell(event);
    };

    openView(frame.current, {
      app,
      sample: exampleOf(app),
      look,
      surface,
      log,
      theme: () => latest.current.theme,
      signal: over.signal,
      size: (px) => {
        heights.set(last, px);
        setHeight(px);
        setWait("over");
        latest.current.onReady?.();
      },
      note: (note) => {
        send({ type: "note", note });
      },
    }).then(
      (opened) => {
        view.current = opened;
      },
      (error: unknown) => {
        latest.current.onReady?.();
        send({
          type: "failed",
          message: messageOf(error),
        });
      },
    );
    return () => {
      clearTimeout(timer);
      over.abort();
    };
  }, []);

  useEffect(() => {
    view.current?.retheme();
  }, [theme]);

  return (
    <div className="relative" style={{ height }}>
      {wait === "long" && (
        <p
          role="status"
          className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"
        >
          Getting the data
        </p>
      )}
      <iframe
        ref={frame}
        sandbox="allow-scripts allow-same-origin"
        title={app.title}
        className={cn(
          "block w-full rounded-lg",
          wait === "long" && "opacity-0",
        )}
        style={{ height }}
      />
    </div>
  );
}

type Opened = FrameProps & { id: string; place: string };

const ignore = () => undefined;

export function SteadyFrame({ id, place, ...now }: Opened) {
  const [ready, setReady] = useState("");
  const shown = useRef<Opened>(null);
  const before = shown.current;
  const swapping =
    ready !== id && !!before && before.id !== id && before.place === place;

  useEffect(() => {
    if (!swapping) shown.current = { id, place, ...now };
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setReady(id);
    }, LONGEST);
    return () => {
      clearTimeout(timer);
    };
  }, [id]);

  const frames: Opened[] = [
    ...(swapping ? [before] : []),
    { id, place, ...now },
  ];
  return (
    <div className="relative">
      {frames.map((opened) => {
        const { id: key, app, look, surface, log, tell } = opened;
        const waits = swapping && key === id;
        return (
          <div
            key={key}
            className={cn(
              waits && "pointer-events-none absolute inset-x-0 top-0 opacity-0",
            )}
          >
            <AppFrame
              app={app}
              look={look}
              surface={surface}
              log={!!log && key === id}
              tell={key === id ? tell : ignore}
              onReady={() => {
                if (key === id) setReady(id);
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

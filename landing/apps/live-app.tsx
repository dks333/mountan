import { Button } from "../ui/button.js";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { useEffect, useRef, useState } from "react";
import type { LandingApp } from "./find.js";
import { useTheme } from "../parts/use-theme.js";
import type { OpenOptions } from "./open-app.js";
import type { StateId, Surface } from "../../src/preview/surfaces.js";
import { rooms } from "./rooms.js";

type Mode = "light" | "dark";

export function LiveApp({
  app,
  situation = "normal",
  surface,
  theme,
  title,
  className,
  onAsk,
  onNote,
  onHeight,
}: {
  app: LandingApp;
  situation?: StateId;
  surface?: Surface;
  theme?: Mode;
  title?: string;
  className?: string;
  onAsk?: (text: string) => void;
  onNote?: (text: string) => void;
  onHeight?: (height: number) => void;
}) {
  const room = rooms[app.name];
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pageTheme = useTheme();
  const mode = theme ?? pageTheme;
  const latest = useRef({ mode, onAsk, onNote, onHeight });
  latest.current = { mode, onAsk, onNote, onHeight };
  const retheme = useRef<() => void>(undefined);

  useEffect(() => {
    retheme.current?.();
  }, [mode]);

  useEffect(() => {
    if (!frame.current) return;
    setHeight(0);
    const over = new AbortController();
    let settled = false;
    let wait: ReturnType<typeof setTimeout>;

    const show = (next: number) => {
      setHeight(next);
      latest.current.onHeight?.(next);
    };

    const size = (next: number) => {
      if (settled) {
        show(next);
        return;
      }
      clearTimeout(wait);
      wait = setTimeout(
        () => {
          settled = true;
          show(next);
        },
        situation === "normal" && next < Math.min(...room) * 0.6 ? 1500 : 60,
      );
    };

    const options: OpenOptions = {
      situation,
      surface,
      theme: () => latest.current.mode,
      signal: over.signal,
      size,
      ask: (text) => latest.current.onAsk?.(text),
      note: (text) => latest.current.onNote?.(text),
    };

    const open = async (element: HTMLIFrameElement) => {
      const { openApp } = await import("./open-app.js");
      retheme.current = await openApp(element, app, options);
    };

    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || !frame.current) return;
        near.disconnect();
        open(frame.current).catch(() => {
          if (!over.signal.aborted) setFailed(true);
        });
      },
      { rootMargin: "300px" },
    );
    near.observe(frame.current);
    return () => {
      over.abort();
      retheme.current = undefined;
      clearTimeout(wait);
      near.disconnect();
    };
  }, [app, situation, surface, room, attempt]);

  if (failed)
    return (
      <div className="flex flex-wrap items-center gap-3 py-4 text-sm">
        <p>The app did not load.</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );

  const kept: Record<`--${string}`, string> = {
    "--narrow": `${room[0]}px`,
    "--wide": `${room[1]}px`,
  };
  return (
    <div className={cn("relative", className)}>
      {!height && (
        <p className="absolute inset-x-4 top-4 text-sm text-muted-foreground">
          Opening {app.title}…
        </p>
      )}
      <iframe
        ref={frame}
        sandbox="allow-scripts"
        title={title ?? app.title}
        aria-busy={!height}
        className={cn(
          "relative block w-full",
          !height && "h-(--narrow) opacity-0 sm:h-(--wide)",
        )}
        style={{ ...kept, height: height || undefined }}
      />
    </div>
  );
}

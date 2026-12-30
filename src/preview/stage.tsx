import { X } from "lucide-react";
import { Canvas, CanvasFrame } from "./ui/canvas.js";
import { Button } from "./ui/button.js";
import { Tooltip } from "./ui/tooltip.js";
import { cn } from "./ui/lib/cn.js";
import { useState, type ReactNode } from "react";
import { go, pickState, pickTool, useAddress } from "./address.js";
import { SteadyFrame } from "./app-frame.js";
import { OpenFailed } from "./open-failed.js";
import type { App } from "./project.js";
import { ResizeGrip } from "./resize-grip.js";
import { SideBySide } from "./side-by-side.js";
import { DEFAULT_SURFACE, STATES, SURFACES, type Surface } from "./surfaces.js";
import type { Opening, OpeningEvent } from "./use-opening.js";

const LEGIBLE = 0.75;

function Single({
  surface,
  children,
}: {
  surface: Surface;
  children: ReactNode;
}) {
  const v = useAddress();
  const width = v.width || surface.width;
  const [drag, setDrag] = useState<number | null>(null);
  const dragging = drag !== null;
  return (
    <CanvasFrame
      id="app-frame"
      className={cn(dragging && "select-none [&_iframe]:pointer-events-none")}
      style={{ width: drag ?? width, background: surface.page[v.theme] }}
    >
      {children}
      {(["left", "right"] as const).map((side) => (
        <ResizeGrip
          key={side}
          side={side}
          width={width}
          usual={surface.width}
          onResize={setDrag}
        />
      ))}
      {dragging && (
        <output className="absolute top-full left-1/2 origin-top -translate-x-1/2 translate-y-[calc(10px/var(--zoom))] scale-[calc(1/var(--zoom))] rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground tabular-nums">
          {drag}
        </output>
      )}
    </CanvasFrame>
  );
}

function Width({ surface }: { surface: Surface }) {
  const { width } = useAddress();
  if (!width || width === surface.width) return null;
  return (
    <Tooltip content={`Back to ${surface.width} px`} side="top">
      <Button
        variant="ghost"
        size="sm"
        className="pr-1.5 tabular-nums"
        aria-label={`${width} px wide. Back to ${surface.width} px`}
        onClick={() => {
          go({ w: null }, { replace: true });
        }}
      >
        {width} px
        <X className="size-3.5" />
      </Button>
    </Tooltip>
  );
}

export function Stage({
  app,
  surface,
  opening,
  tell,
}: {
  app: App;
  surface: Surface | null;
  opening: Opening;
  tell: (event: OpeningEvent) => void;
}) {
  const v = useAddress();
  const { key, failure } = opening;
  const every =
    failure !== null
      ? null
      : !surface
        ? "tool"
        : v.state === "all"
          ? "state"
          : null;

  const content = () => {
    if (failure !== null)
      return (
        <Single surface={surface ?? DEFAULT_SURFACE}>
          <OpenFailed message={failure} />
        </Single>
      );
    if (!surface)
      return (
        <SideBySide
          key={key}
          app={app}
          all={SURFACES.map((s) => ({
            name: s.name,
            what: `${s.width} px`,
            look: v.state === "all" ? "normal" : v.state,
            surface: s,
            width: s.width,
            open: () => {
              pickTool(s.id);
            },
          }))}
        />
      );
    if (v.state === "all")
      return (
        <SideBySide
          key={key}
          app={app}
          all={STATES.map((s) => ({
            name: s.name,
            what: "",
            look: s.id,
            surface,
            width: v.width || surface.width,
            open: () => {
              pickState(s.id);
            },
          }))}
        />
      );
    return (
      <Single surface={surface}>
        <SteadyFrame
          id={key}
          place={`${v.state} ${v.times}`}
          app={app}
          look={v.state}
          surface={surface}
          log
          tell={tell}
        />
      </Single>
    );
  };

  return (
    <Canvas
      key={every ?? surface?.id}
      label="Canvas"
      least={every ? 0 : LEGIBLE}
      className="min-h-0 flex-1"
      tools={surface && !every && <Width surface={surface} />}
    >
      {content()}
    </Canvas>
  );
}

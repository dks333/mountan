import { useEffect, useRef, useState } from "react";
import { STATES, SURFACES, type StateId } from "../../src/preview/surfaces.js";
import { cn } from "../../src/preview/ui/lib/cn.js";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "../../src/preview/ui/toggle-group.js";
import { app } from "../apps/find.js";
import { LiveApp } from "../apps/live-app.js";
import { useTheme } from "./use-theme.js";

const LEGIBLE = 0.75;

const opened = app("team-usage");
const [surface] = SURFACES;

function Stage({ state }: { state: StateId }) {
  const theme = useTheme();
  const room = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);
  const [shown, setShown] = useState({ state, height: 0 });
  const { height } = shown;
  const zoom =
    height && space ? Math.min(1, Math.max(LEGIBLE, space / height)) : 1;

  useEffect(() => {
    if (!room.current) return;
    const watch = new ResizeObserver(([entry]) => {
      setSpace(entry.contentRect.height);
    });
    watch.observe(room.current);
    return () => {
      watch.disconnect();
    };
  }, []);

  const states = shown.state === state ? [state] : [shown.state, state];
  return (
    <div
      ref={room}
      className="flex min-h-0 flex-1 [scrollbar-width:none] overflow-x-hidden overflow-y-auto p-px"
    >
      <div
        className="m-auto w-full"
        style={{
          maxWidth: surface.width,
          height: height ? height * zoom : undefined,
        }}
      >
        <div
          className="relative origin-top overflow-hidden rounded-lg shadow-[0_0_0_1px_var(--ui-border)]"
          style={{ background: surface.page[theme], scale: zoom }}
        >
          {states.map((each) => {
            const waits = each !== states[0];
            return (
              <LiveApp
                key={each}
                app={opened}
                situation={each}
                surface={surface}
                title={`Preview of ${opened.title}`}
                className={cn(
                  waits &&
                    "pointer-events-none absolute inset-x-0 top-0 opacity-0",
                )}
                onHeight={(next) => {
                  if (each === state) setShown({ state, height: next });
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function LocalPreview() {
  const theme = useTheme();
  const [state, setState] = useState<StateId>("normal");
  return (
    <div
      data-look="preview"
      data-theme={theme}
      className="font-sans text-base text-foreground"
    >
      <div
        role="group"
        aria-label="The local preview"
        className="flex h-[391px] flex-col items-center overflow-hidden rounded-xl border bg-ground px-3 pt-3 pb-4 shadow-control tab:h-[500px] tab:pb-6"
      >
        <div className="flex min-h-0 w-full max-w-[600px] flex-1">
          <Stage state={state} />
        </div>
        <ToggleGroup
          aria-label="State"
          value={state}
          onValueChange={setState}
          className="mt-3 flex-nowrap rounded-[10px] border bg-background p-1"
        >
          {STATES.map(({ id, name }) => (
            <ToggleGroupItem key={id} value={id}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
}

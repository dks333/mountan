import { Hand, Maximize, Minus, Plus } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { fitTo, nextStop, zoomAt, type Camera } from "./lib/camera.js";
import { cn } from "./lib/cn.js";
import { onPinch } from "./lib/pinch.js";
import { Button } from "./button.js";
import { Tooltip } from "./tooltip.js";

const LINE = 16;
const NOTCH = 15;
const NUDGE = 64;
const GLIDE = 160;
const BEYOND = 20_000;
const COMMAND = navigator.userAgent.includes("Mac") ? "⌘" : "Ctrl";

function Tool({
  label,
  keys,
  className,
  ...props
}: ComponentProps<typeof Button> & { label: string; keys?: string }) {
  return (
    <Tooltip content={keys ? `${label}: ${keys}` : label} side="top">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        className={cn("aria-pressed:bg-selected", className)}
        {...props}
      />
    </Tooltip>
  );
}

function useCamera() {
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const now = useRef(camera);
  const running = useRef(0);

  const move = (next: Camera) => {
    cancelAnimationFrame(running.current);
    now.current = next;
    setCamera(next);
  };

  const glide = (to: Camera) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      move(to);
      return;
    }
    const from = now.current;
    const start = performance.now();

    const step = (time: number) => {
      const part = Math.min(1, Math.max(0, (time - start) / GLIDE));
      const eased = 1 - (1 - part) ** 3;

      const at = (a: number, b: number) => a + (b - a) * eased;

      move({
        x: at(from.x, to.x),
        y: at(from.y, to.y),
        zoom: at(from.zoom, to.zoom),
      });
      if (part < 1) running.current = requestAnimationFrame(step);
    };

    cancelAnimationFrame(running.current);
    running.current = requestAnimationFrame(step);
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(running.current);
    },
    [],
  );

  return { camera, now, move, glide };
}

function Canvas({
  label,
  least = 0,
  tools,
  className,
  children,
}: {
  label: string;
  least?: number;
  tools?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const whole = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const kept = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const { camera, now, move, glide } = useCamera();
  const [hand, setHand] = useState(false);
  const [space, setSpace] = useState(false);
  const [dragging, setDragging] = useState(false);
  const grabs = hand || space;

  const fitted = () => {
    if (!room.current || !content.current) return now.current;
    const { offsetWidth, offsetHeight } = content.current;
    return fitTo(
      { width: offsetWidth || 1, height: offsetHeight || 1 },
      {
        width: room.current.clientWidth,
        height: room.current.clientHeight,
      },
      least,
    );
  };

  const fit = () => {
    kept.current = false;
    glide(fitted());
  };

  const middle = () => ({
    x: (room.current?.clientWidth ?? 0) / 2,
    y: (room.current?.clientHeight ?? 0) / 2,
  });

  const zoomTo = (zoom: number) => {
    kept.current = true;
    glide(zoomAt(now.current, zoom, middle()));
  };

  useLayoutEffect(() => {
    if (!room.current || !content.current) return;
    const frames = content.current;
    let width = frames.offsetWidth;

    const follow = () => {
      const grown = frames.offsetWidth - width;
      width += grown;
      if (frames.contains(document.activeElement)) kept.current = true;
      if (!kept.current) move(fitted());
      else if (grown)
        flushSync(() => {
          const { x, y, zoom } = now.current;
          move({ x: x - (grown * zoom) / 2, y, zoom });
        });
    };

    room.current.scrollTo(BEYOND, BEYOND);
    const watch = new ResizeObserver(follow);
    watch.observe(room.current);
    watch.observe(frames);
    follow();
    return () => {
      watch.disconnect();
    };
  }, []);

  useEffect(() => {
    const on = whole.current;
    if (!on) return;

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      kept.current = true;
      const unit = e.deltaMode ? LINE : 1;
      const from = now.current;
      if (e.ctrlKey || e.metaKey) {
        const by = Math.min(NOTCH, Math.max(-NOTCH, e.deltaY * unit));
        const box = on.getBoundingClientRect();
        move(
          zoomAt(from, from.zoom * Math.exp(-by / 100), {
            x: e.clientX - box.left,
            y: e.clientY - box.top,
          }),
        );
        return;
      }
      const sideways = e.shiftKey && !e.deltaX;
      move({
        ...from,
        x: from.x - (sideways ? e.deltaY : e.deltaX) * unit,
        y: from.y - (sideways ? 0 : e.deltaY) * unit,
      });
    };

    const pan = (x: number, y: number) => {
      kept.current = true;
      move({ ...now.current, x: now.current.x + x, y: now.current.y + y });
    };

    const zoomIn = () => {
      zoomTo(nextStop(now.current.zoom, 1));
    };

    const zooms: Record<string, (() => void) | undefined> = {
      "+": zoomIn,
      "=": zoomIn,
      "-": () => {
        zoomTo(nextStop(now.current.zoom, -1));
      },
      "0": () => {
        zoomTo(1);
      },
    };

    const keys: Record<string, (() => void) | undefined> = {
      ...zooms,
      " ": () => {
        setSpace(true);
      },
      ArrowLeft: () => {
        pan(NUDGE, 0);
      },
      ArrowRight: () => {
        pan(-NUDGE, 0);
      },
      ArrowUp: () => {
        pan(0, NUDGE);
      },
      ArrowDown: () => {
        pan(0, -NUDGE);
      },
    };

    const down = (e: KeyboardEvent) => {
      if (e.altKey) return;
      const command = e.metaKey || e.ctrlKey;
      if (!command && e.target !== document.body && e.target !== room.current)
        return;
      const act = command
        ? zooms[e.key]
        : e.shiftKey && e.code === "Digit1"
          ? fit
          : keys[e.key];
      if (!act) return;
      e.preventDefault();
      act();
    };

    const up = (e: KeyboardEvent) => {
      if (e.key === " ") setSpace(false);
    };

    const leave = () => {
      setSpace(false);
    };

    const keepPageSize = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };

    const stopPinching = onPinch(window, (e) => {
      if (e.target instanceof Node && on.contains(e.target))
        on.dispatchEvent(new WheelEvent("wheel", e));
    });

    on.addEventListener("wheel", wheel, { passive: false });
    addEventListener("wheel", keepPageSize, { passive: false });
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", leave);
    return () => {
      stopPinching();
      on.removeEventListener("wheel", wheel);
      removeEventListener("wheel", keepPageSize);
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", leave);
    };
  }, []);

  useEffect(() => {
    if (!hand) return;

    const leave = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (
        [...document.querySelectorAll("[role=dialog], [role=listbox]")].some(
          (open) => open.checkVisibility(),
        ) ||
        document.activeElement?.closest("[data-escape]")
      )
        return;
      setHand(false);
    };

    addEventListener("keydown", leave, { capture: true });
    return () => {
      removeEventListener("keydown", leave, { capture: true });
    };
  }, [hand]);

  const press = (e: PointerEvent<HTMLDivElement>) => {
    const inFrame =
      e.target instanceof Element &&
      e.target.closest("[data-slot=canvas-frame]");
    if (inFrame) kept.current = true;
    if (e.button > 1 || (inFrame && e.button === 0)) return;
    if (e.button === 1) e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
  };

  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const was = pointers.current.get(e.pointerId);
    if (!was) return;
    kept.current = true;
    const is = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, is);
    const from = now.current;
    if (!other) {
      move({ ...from, x: from.x + is.x - was.x, y: from.y + is.y - was.y });
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();

    const apart = (p: typeof is) => Math.hypot(p.x - other.x, p.y - other.y);

    move(
      zoomAt(from, (from.zoom * apart(is)) / Math.max(1, apart(was)), {
        x: other.x - box.left,
        y: other.y - box.top,
      }),
    );
  };

  const drop = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDragging(false);
  };

  return (
    <div
      ref={whole}
      data-slot="canvas"
      className={cn("relative isolate overflow-hidden", className)}
    >
      <div
        ref={room}
        role="group"
        aria-label={label}
        tabIndex={0}
        className={cn(
          "peer absolute inset-0 touch-none overflow-hidden outline-none",
          dragging ? "cursor-grabbing select-none" : grabs && "cursor-grab",
        )}
        onPointerDown={press}
        onPointerMove={drag}
        onPointerUp={drop}
        onPointerCancel={drop}
        onScroll={(e) => {
          const { scrollLeft, scrollTop } = e.currentTarget;
          if (scrollLeft === BEYOND && scrollTop === BEYOND) return;
          e.currentTarget.scrollTo(BEYOND, BEYOND);
          kept.current = true;
          flushSync(() => {
            move({
              ...now.current,
              x: now.current.x + BEYOND - scrollLeft,
              y: now.current.y + BEYOND - scrollTop,
            });
          });
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: `calc(100% + ${2 * BEYOND}px)`,
            height: `calc(100% + ${2 * BEYOND}px)`,
          }}
        />
        <div
          ref={content}
          data-slot="canvas-content"
          className={cn(
            "absolute top-0 left-0 w-max origin-top-left",
            (dragging || grabs) && "pointer-events-none",
          )}
          style={{
            transform: `translate(${BEYOND + camera.x}px, ${BEYOND + camera.y}px) scale(${camera.zoom})`,
            ...{ "--zoom": camera.zoom },
          }}
        >
          {children}
        </div>
      </div>
      <div
        role="toolbar"
        aria-label="Zoom"
        className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border bg-background p-1 peer-focus-visible:border-ring"
      >
        <Tool
          label="Drag from anywhere"
          keys={hand ? "Esc to stop" : undefined}
          aria-pressed={hand}
          onClick={() => {
            setHand(!hand);
          }}
        >
          <Hand />
        </Tool>
        <Tool
          label="Zoom out"
          keys={`${COMMAND} - or ${COMMAND} scroll`}
          onClick={() => {
            zoomTo(nextStop(now.current.zoom, -1));
          }}
        >
          <Minus />
        </Tool>
        <Tooltip content={`Back to 100%: ${COMMAND} 0`} side="top">
          <Button
            variant="ghost"
            size="sm"
            className="w-12 px-0 tabular-nums"
            onClick={() => {
              zoomTo(1);
            }}
          >
            {Math.round(camera.zoom * 100)}%
          </Button>
        </Tooltip>
        <Tool
          label="Zoom in"
          keys={`${COMMAND} + or ${COMMAND} scroll`}
          onClick={() => {
            zoomTo(nextStop(now.current.zoom, 1));
          }}
        >
          <Plus />
        </Tool>
        <Tool label="Show all of it" keys="Shift 1" onClick={fit}>
          <Maximize />
        </Tool>
        {tools}
      </div>
    </div>
  );
}

function CanvasFrame({
  label,
  className,
  children,
  ...props
}: ComponentProps<"figure"> & { label?: ReactNode }) {
  return (
    <figure
      data-slot="canvas-frame"
      className={cn(
        "relative rounded-lg shadow-[0_0_0_calc(1px/var(--zoom))_var(--ui-border)]",
        className,
      )}
      {...props}
    >
      {label && (
        <figcaption className="absolute bottom-full left-0 flex w-[calc(100%*var(--zoom))] origin-bottom-left scale-[calc(1/var(--zoom))] items-baseline gap-2 pb-1.5 text-xs whitespace-nowrap">
          {label}
        </figcaption>
      )}
      {children}
    </figure>
  );
}

export { Canvas, CanvasFrame };

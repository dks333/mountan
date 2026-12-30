import { useState } from "react";
import { cn } from "./ui/lib/cn.js";
import { at, go } from "./address.js";

const MIN = 280;
const MAX = 1200;

const PHONE = 360;
const PULL = 12;

const within = (width: number) => Math.min(MAX, Math.max(MIN, width));

const SIDES = {
  left: { label: "Left edge of the app", grow: -1, place: "right-full" },
  right: { label: "Right edge of the app", grow: 1, place: "left-full" },
};

export function ResizeGrip({
  side,
  width,
  usual,
  onResize,
}: {
  side: keyof typeof SIDES;
  width: number;
  usual: number;
  onResize: (width: number | null) => void;
}) {
  const { label, grow, place } = SIDES[side];
  const [from, setFrom] = useState<{
    x: number;
    width: number;
    zoom: number;
  }>();

  const widthAt = (x: number) =>
    from
      ? snapped(
          within(
            Math.round(from.width + (2 * grow * (x - from.x)) / from.zoom),
          ),
        )
      : width;

  const snapped = (next: number) =>
    [PHONE, usual].find((stop) => Math.abs(stop - next) <= PULL) ?? next;

  const keep = (next: number) => {
    go({ w: next === usual ? null : String(next) }, { replace: true });
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      aria-valuetext={`${width} px`}
      tabIndex={0}
      title="Drag to change the width. Double-click to reset it."
      className={cn(
        "group absolute inset-y-0 flex w-5 cursor-ew-resize touch-none items-center justify-center rounded-md",
        place,
      )}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const { offsetHeight } = e.currentTarget;
        const { height } = e.currentTarget.getBoundingClientRect();
        setFrom({ x: e.clientX, width, zoom: height / offsetHeight });
        onResize(width);
      }}
      onPointerMove={(e) => {
        if (from) onResize(widthAt(e.clientX));
      }}
      onPointerUp={(e) => {
        if (from && e.clientX !== from.x) keep(widthAt(e.clientX));
        setFrom(undefined);
        onResize(null);
      }}
      onPointerCancel={() => {
        setFrom(undefined);
        onResize(null);
      }}
      onDoubleClick={() => {
        go({ w: null }, { replace: true });
      }}
      onKeyDown={(e) => {
        const now = at().width || width;
        if (e.key === "ArrowLeft") keep(within(now - 20 * grow));
        if (e.key === "ArrowRight") keep(within(now + 20 * grow));
      }}
    >
      <span
        className={cn(
          "h-9 w-1 rounded-full bg-foreground/35 group-hover:bg-foreground/50 group-focus-visible:bg-foreground/50",
          from && "bg-foreground/70",
        )}
      />
    </div>
  );
}

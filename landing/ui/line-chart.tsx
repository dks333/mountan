import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { line, type Point } from "./line.js";
import { chartTime, niceTicks, roundTimes, timeText } from "./scale.js";
import { useDrag } from "./use-drag.js";
import { useWidth } from "./use-width.js";

export type Range = readonly [from: number, to: number];

export type Series = {
  label: string;
  color: string;
  values: readonly number[];
  filled?: boolean;
};

const HEIGHT = 200;
const TOP = 10;
const BOTTOM = 24;
const TALL = HEIGHT - TOP - BOTTOM;
const LABEL = 6.8;

const MOVES: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  Home: -Infinity,
  End: Infinity,
};

export function LineChart({
  label,
  times: given,
  series,
  range,
  onRangeChange,
  locale,
  children,
}: {
  label: string;
  times: readonly string[];
  series: readonly Series[];
  range: Range | null;
  onRangeChange: (range: Range | null) => void;
  locale: string;
  children: (range: string) => ReactNode;
}) {
  const { ref, width } = useWidth<HTMLDivElement>(560);
  const [at, setAt] = useState<number | null>(null);
  const [drawn, setDrawn] = useState<Range | null>(null);
  const start = useRef(0);

  const times = given.map(chartTime);
  const last = times.length - 1;
  const from = times[0];
  const span = times[last] - from;
  const text = timeText(locale, span);

  const count = (value: number) => value.toLocaleString(locale);

  const ticks = niceTicks(0, Math.max(...series.flatMap((s) => s.values)));
  const top = ticks[ticks.length - 1];
  const gutter = count(top).length * LABEL + 12;
  const wide = Math.max(1, width - gutter);
  const shown = drawn ?? range;

  const x = (index: number) => ((times[index] - from) / span) * wide;

  const y = (value: number) => TOP + TALL * (1 - value / top);

  const marks = roundTimes(
    times,
    Math.min(8, Math.max(2, Math.floor(wide / 64))),
  );
  const half =
    (LABEL * Math.max(...times.map((t) => text.short(t).length))) / 2;
  const spots = marks
    .map((index) => {
      const middle = x(index);
      return {
        index,
        left: Math.max(0, middle - half),
        fits: middle + half <= wide,
      };
    })
    .filter(({ fits }) => fits)
    .filter(
      ({ left }, index, all) =>
        !index || left - all[index - 1].left >= half * 2 + 8,
    );

  const indexAt = (clientX: number) => {
    const inside = clientX - (ref.current?.getBoundingClientRect().left ?? 0);
    return times.reduce(
      (best, _, index) =>
        Math.abs(x(index) - inside) < Math.abs(x(best) - inside) ? index : best,
      0,
    );
  };

  const reach = (to: number): Range => [
    Math.min(start.current, to),
    Math.max(start.current, to),
  ];

  const follow = useDrag({
    move: ({ clientX }) => {
      setDrawn(reach(indexAt(clientX)));
    },
    drop: ({ clientX }) => {
      const picked = reach(indexAt(clientX));
      onRangeChange(picked[0] === picked[1] ? null : picked);
    },
    end: () => {
      setDrawn(null);
    },
  });

  const point = ({ clientX }: PointerEvent) => {
    setAt(indexAt(clientX));
  };

  const step = (event: KeyboardEvent) => {
    if (event.key === "Escape") onRangeChange(null);
    const move = MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    const to = Math.min(
      last,
      Math.max(0, (at ?? (move > 0 ? -1 : last + 1)) + move),
    );
    if (event.shiftKey) onRangeChange(reach(to));
    else start.current = to;
    setAt(to);
  };

  const lines = series.map(({ label: name, color, values, filled }) => {
    const points = values.map((value, index): Point => [x(index), y(value)]);
    return (
      <g key={name}>
        {filled && (
          <path d={`${line(points)}V${y(0)}H0Z`} fill={color} opacity={0.1} />
        )}
        <path
          d={line(points)}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    );
  });

  const read = at ?? last;

  return (
    <figure className="grid min-w-0 gap-1">
      <div className="flex flex-wrap items-baseline gap-x-5 text-sm text-muted-foreground">
        {series.map(({ label: name, color, values }) => (
          <span key={name} className="flex items-baseline gap-1.5">
            <span
              className="size-2 self-center rounded-[2.5px]"
              style={{ background: color }}
            />
            {name}
            <span className="font-medium text-foreground tabular-nums">
              {count(values[read])}
            </span>
          </span>
        ))}
        <span className="tabular-nums">{text.full(times[read])}</span>
      </div>
      <div
        ref={ref}
        role="group"
        tabIndex={0}
        aria-label={label}
        className="relative cursor-crosshair touch-pan-y rounded-sm outline-offset-4 select-none"
        style={{ height: HEIGHT }}
        onPointerMove={point}
        onPointerLeave={({ pointerType }) => {
          if (pointerType !== "touch") setAt(null);
        }}
        onBlur={() => {
          setAt(null);
        }}
        onPointerDown={(event) => {
          point(event);
          if (event.button !== 0) return;
          start.current = indexAt(event.clientX);
          follow();
        }}
        onKeyDown={step}
      >
        {ticks.map((tick) => (
          <div
            key={tick}
            aria-hidden
            className="absolute left-0 h-px bg-border"
            style={{ top: Math.round(y(tick)), width: wide }}
          >
            <span className="absolute top-0 left-full -translate-y-1/2 pl-3 text-xs leading-none text-muted-foreground tabular-nums">
              {count(tick)}
            </span>
          </div>
        ))}
        {spots.map(({ index, left }) => (
          <span
            key={index}
            aria-hidden
            className={cn(
              "absolute text-xs leading-none whitespace-nowrap text-muted-foreground tabular-nums",
              at === index && "text-foreground",
            )}
            style={{ top: HEIGHT - BOTTOM + 12, left }}
          >
            {text.short(times[index])}
          </span>
        ))}
        <svg
          aria-hidden
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {shown && (
            <>
              <clipPath id="range">
                <rect
                  x={x(shown[0])}
                  width={x(shown[1]) - x(shown[0])}
                  height={HEIGHT}
                />
              </clipPath>
              <rect
                x={x(shown[0])}
                y={TOP}
                width={x(shown[1]) - x(shown[0])}
                height={TALL}
                fill="var(--ui-muted)"
              />
            </>
          )}
          {at !== null && (
            <rect
              x={x(at) - 0.5}
              y={TOP}
              width={1}
              height={TALL}
              fill="var(--ui-input)"
            />
          )}
          <g opacity={shown ? 0.3 : 1}>{lines}</g>
          {shown && <g clipPath="url(#range)">{lines}</g>}
          {at !== null &&
            series.map(({ label: name, color, values }) => (
              <circle
                key={name}
                cx={x(at)}
                cy={y(values[at])}
                r={4.5}
                fill={color}
                stroke="var(--ui-background)"
                strokeWidth={2}
              />
            ))}
        </svg>
      </div>
      {range && (
        <div className="mt-2 flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          {children(text.between(times[range[0]], times[range[1]]))}
        </div>
      )}
    </figure>
  );
}

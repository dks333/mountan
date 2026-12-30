import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { useThreshold, type ThresholdProps } from "./use-threshold.js";
import { useWidth } from "./use-width.js";

export type BarListItem = { name: string; value: number };

type Scale = {
  width: number;
  share: (value: number) => number;
  lines: readonly number[];
  valueDelta: (pixels: number) => number;
  hold: (on: boolean) => void;
};

const ScaleContext = createContext<Scale | null>(null);

function useScale() {
  const scale = use(ScaleContext);
  if (!scale) throw new Error("This part belongs inside BarList");
  return scale;
}

function BarList({
  className,
  label,
  items,
  limit,
  include = [],
  most = 8,
  format = String,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: string;
  items: readonly BarListItem[];
  limit?: number | undefined;
  include?: readonly number[] | undefined;
  most?: number | undefined;
  format?: ((value: number) => string) | undefined;
  children?: ReactNode;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [all, setAll] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const shown = all ? items : items.slice(0, most);
  const longest = [
    ...items.map(({ value }) => value),
    ...include,
    limit ?? 0,
  ].reduce((a, b) => Math.max(a, b), 0);
  const top = held ?? (longest || 1);

  const share = (value: number) => Math.min(1, Math.max(0, value / top));

  return (
    <ScaleContext
      value={{
        width,
        share,
        lines: limit === undefined ? include : [...include, limit],
        valueDelta: (pixels) => (width ? (pixels / width) * top : 0),
        hold: (on) => {
          setHeld(on ? top : null);
        },
      }}
    >
      <div
        role="group"
        aria-label={label}
        data-slot="bar-list"
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 text-sm select-none [-webkit-touch-callout:none] has-data-[slot=bar-list-line]:pt-8",
          className,
        )}
        {...props}
      >
        <ul className="contents">
          {shown.map(({ name, value }, index) => (
            <li key={name} className="contents">
              <BarListBar
                name={name}
                value={value}
                limit={limit}
                row={index + 1}
              />
              <span
                className="col-start-2 text-right font-medium tabular-nums"
                style={{ gridRow: index + 1 }}
              >
                {format(value)}
              </span>
            </li>
          ))}
        </ul>
        <div
          ref={ref}
          className="pointer-events-none relative col-start-1 self-stretch"
          style={{ gridRow: `1 / span ${Math.max(1, shown.length)}` }}
        >
          {children}
        </div>
        {items.length > most && (
          <button
            type="button"
            className="col-start-1 w-fit rounded-sm px-2.5 text-left leading-7 whitespace-nowrap text-muted-foreground hover:text-foreground"
            onClick={() => {
              setAll(!all);
            }}
          >
            {all ? "Show fewer" : `Show all ${items.length}`}
          </button>
        )}
      </div>
    </ScaleContext>
  );
}

function BarListBar({
  name,
  value,
  limit,
  row,
}: BarListItem & { limit: number | undefined; row: number }) {
  const { share, width, lines } = useScale();
  const text = useRef<HTMLSpanElement>(null);
  const [need, setNeed] = useState(0);
  const over = limit !== undefined && value > limit;
  const start = [value, ...lines]
    .map((edge) => share(edge) * width)
    .sort((a, b) => a - b)
    .reduce(
      (from, edge) => (from < edge && edge < from + need ? edge : from),
      0,
    );

  useLayoutEffect(() => {
    setNeed(text.current?.scrollWidth ?? 0);
  }, [name, width]);

  return (
    <span
      className="relative col-start-1 flex h-8 min-w-0 items-center"
      style={{ gridRow: row }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 flex overflow-hidden rounded-[6px]"
        style={{ width: `${share(value) * 100}%`, minWidth: value > 0 ? 3 : 0 }}
      >
        <span
          className="bg-selected"
          style={{ width: over ? `${(limit / value) * 100}%` : "100%" }}
        />
        {over && <span className="flex-1 bg-destructive/20" />}
      </span>
      <span
        ref={text}
        className="pointer-events-none relative z-6 max-w-full truncate px-2.5"
        style={{ marginLeft: Math.max(0, Math.min(start, width - need)) }}
      >
        {name}
      </span>
    </span>
  );
}

const inside = (share: number) =>
  `clamp(1.25rem, ${share * 100}%, calc(100% - 1.25rem))`;

function BarListReference({
  value,
  label,
  near,
}: {
  value: number;
  label: string;
  near?: number | undefined;
}) {
  const { share, width } = useScale();
  const line = share(value) * width;
  const other = near === undefined ? -Infinity : share(near) * width;
  const beside = Math.abs(line - other) < 60 ? Math.sign(line - other) * 22 : 0;
  const middle = Math.min(width - 32, Math.max(32, line + beside));
  const free = Math.abs(middle - Math.max(32, other)) >= 54;
  return (
    <div
      aria-hidden
      data-slot="bar-list-line"
      className="pointer-events-none absolute inset-0"
    >
      <span
        className="absolute inset-y-0 border-l border-dashed border-muted-foreground"
        style={{ left: Math.round(line) }}
      />
      {free && (
        <span
          className="absolute -top-7 -translate-x-1/2 text-xs leading-6 whitespace-nowrap text-muted-foreground tabular-nums"
          style={{ left: middle }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function BarListThreshold(props: ThresholdProps) {
  const { className, value, valueText, disabled } = props;
  const { share, width, valueDelta, hold } = useScale();
  const slider = useThreshold(props, "horizontal", valueDelta, hold);
  return (
    <>
      <div
        {...slider}
        data-slot="bar-list-line"
        className={cn(
          "peer absolute -top-7 bottom-0 z-5 w-6 -translate-x-1/2 touch-none outline-none pointer-coarse:w-11",
          disabled
            ? "pointer-events-none"
            : "pointer-events-auto cursor-ew-resize",
          className,
        )}
        style={{ left: Math.round(share(value) * width) }}
      >
        <span className="absolute top-6 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-foreground" />
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute -top-7 z-6 -translate-x-1/2 rounded-sm bg-foreground px-2 text-xs leading-5.5 font-medium whitespace-nowrap text-background tabular-nums peer-[&:focus-visible:not([data-by-pointer])]:outline-2 peer-[&:focus-visible:not([data-by-pointer])]:outline-offset-2 peer-[&:focus-visible:not([data-by-pointer])]:outline-ring"
        style={{ left: inside(share(value)) }}
      >
        {valueText ?? value}
      </span>
    </>
  );
}

export { BarList, BarListReference, BarListThreshold };

import {
  createContext,
  use,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { useDrag } from "./use-drag.js";
import { Meter } from "./meter.js";

export type BoardOrder = Readonly<Record<string, readonly string[]>>;

type BoardState = {
  dragging: string | null;
  disabled: boolean;
  pick: (event: ReactPointerEvent<HTMLElement>, id: string) => void;
  step: (id: string, key: string) => boolean;
};

const BoardContext = createContext<BoardState | null>(null);

function find(order: BoardOrder, id: string) {
  for (const [lane, ids] of Object.entries(order))
    if (ids.includes(id)) return { lane, index: ids.indexOf(id) };
  return null;
}

function place(
  order: BoardOrder,
  id: string,
  lane: string,
  index: number,
): BoardOrder {
  return Object.fromEntries(
    Object.entries(order).map(([name, ids]) => {
      const rest = ids.filter((other) => other !== id);
      return [name, name === lane ? rest.toSpliced(index, 0, id) : rest];
    }),
  );
}

function nearest(board: HTMLElement | null, x: number, y: number) {
  let lane: HTMLElement | null = null;
  let least = Infinity;
  for (const each of board?.querySelectorAll<HTMLElement>("[data-lane]") ??
    []) {
    const box = each.getBoundingClientRect();
    const away = Math.hypot(
      Math.max(box.left - x, 0, x - box.right),
      Math.max(box.top - y, 0, y - box.bottom),
    );
    if (away < least) {
      lane = each;
      least = away;
    }
  }
  return lane;
}

function Board({
  className,
  value,
  onValueChange,
  disabled = false,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children" | "ref"> & {
  value: BoardOrder;
  onValueChange: (value: BoardOrder) => void;
  disabled?: boolean;
  children: (order: BoardOrder) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; order: BoardOrder } | null>(
    null,
  );
  const picked = useRef<{
    id: string;
    x: number;
    y: number;
    card: HTMLElement;
    ghost?: HTMLElement;
    order?: BoardOrder;
  }>(null);
  const refocus = useRef<string>(null);
  const order = drag?.order ?? value;

  const item = (id: string) =>
    root.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);

  useLayoutEffect(() => {
    if (refocus.current) item(refocus.current)?.focus();
    refocus.current = null;
  });

  const lift = (card: HTMLElement) => {
    const copy = card.cloneNode(true);
    if (!(copy instanceof HTMLElement)) return undefined;
    const { left, top, width } = card.getBoundingClientRect();
    copy.removeAttribute("data-id");
    copy.setAttribute("aria-hidden", "true");
    copy.className += " pointer-events-none bg-popover! shadow-overlay";
    Object.assign(copy.style, {
      position: "fixed",
      zIndex: "50",
      margin: "0",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
    });
    document.body.append(copy);
    return copy;
  };

  const follow = useDrag({
    move: ({ clientX, clientY }) => {
      const from = picked.current;
      if (!from) return;
      const dx = clientX - from.x;
      const dy = clientY - from.y;
      if (!from.ghost) {
        if (Math.hypot(dx, dy) < 5) return;
        const ghost = lift(from.card);
        if (ghost) from.ghost = ghost;
      }
      if (from.ghost) from.ghost.style.translate = `${dx}px ${dy}px`;
      const lane = nearest(root.current, clientX, clientY);
      const name = lane?.dataset.lane;
      if (lane && name !== undefined) {
        const others = [
          ...lane.querySelectorAll<HTMLElement>("[data-id]"),
        ].filter((card) => card.dataset.id !== from.id);
        const before = others.findIndex((card) => {
          const box = card.getBoundingClientRect();
          return clientY < box.top + box.height / 2;
        });
        const index = before < 0 ? others.length : before;
        from.order = place(value, from.id, name, index);
      }
      setDrag({ id: from.id, order: from.order ?? value });
    },
    drop: () => {
      const { order } = picked.current ?? {};
      if (order) onValueChange(order);
    },
    end: () => {
      picked.current?.ghost?.remove();
      picked.current = null;
      setDrag(null);
    },
  });

  return (
    <BoardContext
      value={{
        dragging: drag?.id ?? null,
        disabled,
        pick: (event, id) => {
          picked.current = {
            id,
            x: event.clientX,
            y: event.clientY,
            card: event.currentTarget,
          };
          follow();
        },
        step: (id, key) => {
          const at = find(value, id);
          if (!at) return false;
          const lanes = Object.keys(value);
          const lane = lanes.indexOf(at.lane);
          const [to, index] =
            key === "ArrowUp"
              ? [lane, at.index - 1]
              : key === "ArrowDown"
                ? [lane, at.index + 1]
                : key === "ArrowLeft"
                  ? [lane - 1, 0]
                  : key === "ArrowRight"
                    ? [lane + 1, 0]
                    : [-1, -1];
          if (key.slice(0, 5) !== "Arrow") return false;
          const name = lanes[to];
          if (name !== undefined && index >= 0) {
            refocus.current = id;
            onValueChange(place(value, id, name, index));
          }
          return true;
        },
      }}
    >
      <div
        ref={root}
        role="group"
        data-slot="board"
        className={cn(
          "grid min-w-0 gap-x-4 gap-y-5 overflow-x-auto @lg:auto-cols-[minmax(10rem,1fr)] @lg:grid-flow-col",
          className,
        )}
        {...props}
      >
        {children(order)}
      </div>
    </BoardContext>
  );
}

function BoardLane({
  className,
  id,
  ...props
}: Omit<ComponentProps<"section">, "id"> & { id: string }) {
  return (
    <section
      data-slot="board-lane"
      data-lane={id}
      className={cn("grid min-w-0 content-start gap-2.5", className)}
      {...props}
    />
  );
}

function BoardLaneHeader({
  className,
  size,
  capacity,
  children,
  ...props
}: ComponentProps<"header"> & {
  size?: number | undefined;
  capacity?: number | undefined;
}) {
  const used = size ?? 0;
  const most = Math.max(capacity ?? 0, used, 1);
  return (
    <header
      data-slot="board-lane-header"
      className={cn("grid gap-1.5", className)}
      {...props}
    >
      <div className="flex items-baseline justify-between gap-3">
        {children}
      </div>
      {capacity === undefined ? (
        <div className="hidden h-2 @lg:block" />
      ) : (
        <Meter value={used} limit={capacity} max={most} />
      )}
    </header>
  );
}

function BoardList({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="board-list"
      className={cn("grid min-h-9 content-start gap-1.5", className)}
      {...props}
    />
  );
}

function BoardItem({
  className,
  id,
  children,
  ...props
}: Omit<ComponentProps<"div">, "id"> & { id: string }) {
  const board = use(BoardContext);
  if (!board) throw new Error("BoardItem belongs inside Board");
  const { dragging, disabled, pick, step } = board;
  return (
    <div
      role="listitem"
      tabIndex={0}
      data-id={id}
      data-slot="board-item"
      data-dragging={dragging === id || undefined}
      aria-roledescription="draggable, use arrow keys to move"
      aria-disabled={disabled || undefined}
      className={cn(
        "flex items-start gap-1 rounded-md bg-muted py-2 pr-3 pl-1 text-sm focus-inset transition-colors duration-100 select-none data-dragging:bg-transparent data-dragging:outline data-dragging:-outline-offset-1 data-dragging:outline-input data-dragging:outline-dashed data-dragging:*:opacity-30",
        !disabled && "cursor-grab hover:bg-selected",
        className,
      )}
      onPointerDown={(event) => {
        if (event.button !== 0 || disabled) return;
        const { target } = event;
        const grip =
          target instanceof Element && target.closest("[data-slot=board-grip]");
        if (event.pointerType === "mouse" || grip) pick(event, id);
      }}
      onKeyDown={(event) => {
        if (!disabled && step(id, event.key)) event.preventDefault();
      }}
      {...props}
    >
      <span
        data-slot="board-grip"
        className="flex h-5 shrink-0 touch-none items-center gap-0.5 px-1.5 *:h-2.5 *:w-0.5 *:bg-input"
      >
        <i />
        <i />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export { Board, BoardItem, BoardLane, BoardLaneHeader, BoardList };

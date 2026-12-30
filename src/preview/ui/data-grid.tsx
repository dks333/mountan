import { Hash, Plus, ToggleLeft, Type, X } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { moved, pasted, scalarFrom, tabbed, type Spot } from "./lib/cells.js";
import { cn } from "./lib/cn.js";
import { columnsOf, isScalar, type Row, type Scalar } from "./lib/shape.js";
import { ScrollArea } from "./scroll-area.js";

const ONLY = "";
const LONGEST = 28;

const widthOf = (rows: Row[], key: string) => {
  const longest = rows.map((row) => String(row[key] ?? "").length);
  return `${Math.min(LONGEST, Math.max(key.length + 2, ...longest)) + 3}ch`;
};

const iconOf = (like: Scalar) =>
  typeof like === "number"
    ? Hash
    : typeof like === "boolean"
      ? ToggleLeft
      : Type;

function CellInput({
  label,
  value,
  like,
  start,
  onChange,
  onDone,
}: {
  label: string;
  value: Scalar;
  like: Scalar;
  start: string | null;
  onChange: (value: Scalar) => void;
  onDone: (move?: "next" | "before" | "down") => void;
}) {
  const [first] = useState(value);
  const [text, setText] = useState(start ?? String(value ?? ""));
  const field = useRef<HTMLInputElement>(null);
  const wrong = scalarFrom(text, like) === undefined;

  const send = (next: string) => {
    setText(next);
    const now = scalarFrom(next, like);
    if (now !== undefined) onChange(now);
  };

  useLayoutEffect(() => {
    field.current?.focus();
    if (start === null) field.current?.select();
    else send(start);
  }, []);

  return (
    <input
      ref={field}
      data-escape=""
      aria-label={label}
      aria-invalid={wrong}
      title={wrong ? "This has to be a number" : undefined}
      autoComplete="off"
      spellCheck={false}
      className={cn(
        "absolute inset-0 size-full bg-field px-2.5 outline-2 -outline-offset-1 outline-ring aria-invalid:outline-destructive",
        typeof like === "number" && "text-right tabular-nums",
      )}
      value={text}
      onChange={(e) => {
        send(e.target.value);
      }}
      onBlur={() => {
        onDone();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          onChange(first);
          onDone();
        } else if ((e.key === "Enter" || e.key === "Tab") && wrong)
          e.preventDefault();
        else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          onDone("down");
        } else if (e.key === "Tab") {
          e.preventDefault();
          onDone(e.shiftKey ? "before" : "next");
        }
      }}
    />
  );
}

export function DataGrid({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Row[] | Scalar[];
  onChange: (value: Row[] | Scalar[]) => void;
}) {
  const bare = value.every(isScalar) && value.length > 0;
  const rows = value.map((row) => (isScalar(row) ? { [ONLY]: row } : row));
  const spare = useRef<{ row: Row; bare: boolean }>(undefined);
  if (rows.length) spare.current = { row: rows[rows.length - 1], bare };
  const columns = columnsOf(rows);
  const [spot, setSpot] = useState<Spot>({ row: 0, column: 0 });
  const [editing, setEditing] = useState<{ start: string | null } | null>(null);
  const table = useRef<HTMLTableElement>(null);
  const wantsFocus = useRef(false);
  const at = {
    row: Math.min(spot.row, Math.max(0, rows.length - 1)),
    column: Math.min(spot.column, Math.max(0, columns.length - 1)),
  };

  useEffect(() => {
    if (!wantsFocus.current || editing) return;
    wantsFocus.current = false;
    table.current?.querySelector<HTMLElement>("td[tabindex='0']")?.focus();
  });

  const send = (next: Row[], plain = bare) => {
    onChange(plain ? next.map((row) => row[ONLY]) : next);
  };

  const set = ({ row, column }: Spot, to: Scalar) => {
    const [key] = columns[column];
    send(rows.map((r, i) => (i === row ? { ...r, [key]: to } : r)));
  };

  const goTo = (next: Spot) => {
    wantsFocus.current = true;
    setEditing(null);
    setSpot(next);
  };

  const add = () => {
    const last = spare.current;
    if (!last) return;
    send([...rows, last.row], last.bare);
    goTo({ row: rows.length, column: 0 });
  };

  const remove = (row: number) => {
    send(rows.filter((_, i) => i !== row));
    goTo({ row: Math.max(0, Math.min(row, rows.length - 2)), column: 0 });
  };

  const press = (e: KeyboardEvent<HTMLTableCellElement>) => {
    if (e.target !== e.currentTarget) return;
    const { key } = e;
    const [name, like] = columns[at.column];
    const now = rows[at.row][name];
    const flips = typeof like === "boolean";
    if (e.metaKey || e.ctrlKey) {
      if (key !== "Backspace") return;
      e.preventDefault();
      remove(at.row);
      return;
    }
    if (e.altKey) return;
    const next =
      key === "Tab"
        ? tabbed(at, e.shiftKey, rows.length, columns.length)
        : moved(at, key, rows.length, columns.length);
    if (next) {
      e.preventDefault();
      goTo(next);
    } else if (flips && (key === "Enter" || key === " ")) {
      e.preventDefault();
      set(at, now !== true);
    } else if (key === "Enter" || key === "F2") {
      e.preventDefault();
      setEditing({ start: null });
    } else if ((key === "Backspace" || key === "Delete") && !flips) {
      e.preventDefault();
      if (typeof like === "number") setEditing({ start: "" });
      else set(at, "");
    } else if (key.length === 1 && !flips) {
      e.preventDefault();
      setEditing({ start: key });
    }
  };

  return (
    <div
      data-slot="data-grid"
      className="overflow-hidden rounded-md border bg-field"
    >
      {rows.length > 0 && (
        <ScrollArea orientation="horizontal">
          <table
            ref={table}
            role="grid"
            aria-label={label}
            className="w-full border-separate border-spacing-0 text-sm"
          >
            {!bare && (
              <thead>
                <tr className="text-left text-muted-foreground *:h-8 *:border-b *:font-normal">
                  <th className="sticky left-0 z-2 w-9 min-w-9 border-r bg-field">
                    <span className="sr-only">Row</span>
                  </th>
                  {columns.map(([key, like]) => {
                    const Icon = iconOf(like);
                    return (
                      <th key={key} className="border-r px-2.5 last:border-r-0">
                        <span
                          className={cn(
                            "flex items-center gap-1.5 font-mono text-xs",
                            typeof like === "number" && "justify-end",
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className="size-3 shrink-0 opacity-70"
                          />
                          {key}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
            )}
            <tbody>
              {rows.map((row, r) => (
                <tr key={r} className="group/row *:h-8 *:border-b">
                  <th className="sticky left-0 z-2 w-9 min-w-9 border-r bg-field p-0 text-center text-xs font-normal text-muted-foreground tabular-nums">
                    <span className="group-focus-within/row:opacity-0 group-hover/row:opacity-0 pointer-coarse:opacity-0">
                      {r + 1}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Remove row ${r + 1} of ${label}`}
                      className="absolute inset-0 grid place-items-center opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 hover:text-destructive pointer-coarse:opacity-100"
                      onClick={() => {
                        remove(r);
                      }}
                    >
                      <X className="size-3.5" />
                    </button>
                  </th>
                  {columns.map(([key, like], c) => {
                    const here = at.row === r && at.column === c;
                    const now = row[key];
                    const number = typeof like === "number";
                    return (
                      <td
                        key={key}
                        role="gridcell"
                        tabIndex={here ? 0 : -1}
                        style={{ minWidth: widthOf(rows, key) }}
                        className={cn(
                          "relative max-w-60 cursor-default truncate border-r px-2.5 select-none last:border-r-0 focus:outline-2 focus:-outline-offset-1 focus:outline-ring",
                          number && "text-right tabular-nums",
                        )}
                        onMouseDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          const again =
                            here && document.activeElement === e.currentTarget;
                          e.preventDefault();
                          if (typeof like === "boolean") {
                            goTo({ row: r, column: c });
                            set({ row: r, column: c }, now !== true);
                          } else if (again) setEditing({ start: null });
                          else goTo({ row: r, column: c });
                        }}
                        onFocus={(e) => {
                          if (e.target === e.currentTarget && !here)
                            setSpot({ row: r, column: c });
                        }}
                        onKeyDown={press}
                        onCopy={(e) => {
                          if (e.target !== e.currentTarget) return;
                          e.preventDefault();
                          e.clipboardData.setData(
                            "text/plain",
                            String(now ?? ""),
                          );
                        }}
                        onPaste={(e) => {
                          if (e.target !== e.currentTarget) return;
                          e.preventDefault();
                          send(
                            pasted(
                              rows,
                              columns,
                              at,
                              e.clipboardData.getData("text/plain"),
                            ),
                          );
                        }}
                      >
                        {now === null || now === undefined ? (
                          <span className="pointer-events-none text-muted-foreground/70">
                            {now === null ? "null" : ""}
                          </span>
                        ) : (
                          String(now)
                        )}
                        {here && editing && (
                          <CellInput
                            label={[label, r + 1, key]
                              .filter(Boolean)
                              .join(" ")}
                            value={now ?? null}
                            like={like}
                            start={editing.start}
                            onChange={(to) => {
                              set({ row: r, column: c }, to);
                            }}
                            onDone={(move) => {
                              if (!move) {
                                wantsFocus.current =
                                  document.activeElement?.tagName === "INPUT";
                                setEditing(null);
                                return;
                              }
                              goTo(
                                (move === "down"
                                  ? moved(
                                      at,
                                      "ArrowDown",
                                      rows.length,
                                      columns.length,
                                    )
                                  : tabbed(
                                      at,
                                      move === "before",
                                      rows.length,
                                      columns.length,
                                    )) ?? at,
                              );
                            }}
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      )}
      {spare.current ? (
        <button
          type="button"
          aria-label={`Add a row to ${label}`}
          className="flex h-8 w-full items-center text-sm text-muted-foreground focus-inset hover:bg-accent hover:text-foreground"
          onClick={add}
        >
          <span className="grid w-9 place-items-center">
            <Plus className="size-3.5" />
          </span>
          Add row
        </button>
      ) : (
        <p className="px-3 py-1.5 text-sm text-muted-foreground">Empty list</p>
      )}
    </div>
  );
}

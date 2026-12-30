import { Folder, FolderOpen } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "./lib/cn.js";

const rowsIn = (tree: HTMLElement) => [
  ...tree.querySelectorAll<HTMLElement>("[data-level]"),
];

const levelOf = (row: HTMLElement) => Number(row.dataset.level);

function Tree({ className, ...props }: ComponentProps<"ul">) {
  const ref = useRef<HTMLUListElement>(null);

  const rest = (on?: HTMLElement) => {
    if (!ref.current) return;
    const rows = rowsIn(ref.current);
    const stop =
      on ??
      rows.find((r) => r === document.activeElement) ??
      rows.find((r) => r.ariaCurrent === "page") ??
      rows.at(0);
    for (const row of rows) row.tabIndex = row === stop ? 0 : -1;
  };

  useLayoutEffect(() => {
    rest();
  });

  const press = (e: KeyboardEvent<HTMLUListElement>) => {
    const rows = rowsIn(e.currentTarget);
    const row = rows.find((r) => r === e.target);
    if (!row || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = rows.indexOf(row);
    const open = row.ariaExpanded;
    let next: HTMLElement | undefined;
    if (e.key === "ArrowDown") next = rows[at + 1];
    else if (e.key === "ArrowUp") next = rows[at - 1];
    else if (e.key === "Home") next = rows[0];
    else if (e.key === "End") next = rows.at(-1);
    else if (e.key === "ArrowRight") {
      if (open === "false") row.click();
      else if (open === "true") next = rows[at + 1];
    } else if (e.key === "ArrowLeft") {
      if (open === "true") row.click();
      else next = rows.slice(0, at).findLast((r) => levelOf(r) < levelOf(row));
    } else return;
    e.preventDefault();
    next?.focus();
  };

  return (
    <ul
      ref={ref}
      data-slot="tree"
      className={cn("grid content-start gap-px", className)}
      onKeyDown={press}
      onFocus={(e) => {
        rest(e.target);
      }}
      {...props}
    />
  );
}

const rowClasses =
  "flex min-h-7.5 w-full min-w-0 items-center gap-2 rounded-md pr-2 text-left text-sm focus-inset select-none hover:bg-accent";

const inset = (level: number) => ({ paddingLeft: 8 + (level - 1) * 20 });

type RowProps = { level?: number; mark?: ReactNode };

function Mark({ children }: { children: ReactNode }) {
  return (
    children && <span className="ml-auto shrink-0 text-xs">{children}</span>
  );
}

function TreeFolder({
  label,
  open,
  onOpenChange,
  level = 1,
  mark,
  children,
}: RowProps & {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const Icon = open ? FolderOpen : Folder;
  return (
    <li className="grid min-w-0 gap-px">
      <button
        type="button"
        data-slot="tree-folder"
        data-level={level}
        aria-expanded={open}
        className={rowClasses}
        style={inset(level)}
        onClick={() => {
          onOpenChange(!open);
        }}
      >
        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{label}</span>
        <Mark>{mark}</Mark>
      </button>
      {open && (
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-2 border-l border-dashed border-input"
            style={{ left: 14.5 + (level - 1) * 20 }}
          />
          <ul className="grid gap-px">{children}</ul>
        </div>
      )}
    </li>
  );
}

function TreeLink({
  selected = false,
  level = 1,
  mark,
  className,
  children,
  ...props
}: ComponentProps<"a"> & RowProps & { selected?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <li className="min-w-0">
      <a
        ref={ref}
        data-slot="tree-link"
        data-level={level}
        aria-current={selected ? "page" : undefined}
        draggable={false}
        className={cn(
          rowClasses,
          "scroll-my-3 aria-[current=page]:bg-selected aria-[current=page]:font-medium",
          className,
        )}
        style={inset(level)}
        {...props}
      >
        <span className="truncate">{children}</span>
        <Mark>{mark}</Mark>
      </a>
    </li>
  );
}

export { Tree, TreeFolder, TreeLink };

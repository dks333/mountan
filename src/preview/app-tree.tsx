import { Input } from "./ui/input.js";
import { cn } from "./ui/lib/cn.js";
import { ScrollArea } from "./ui/scroll-area.js";
import { Tree, TreeFolder, TreeLink } from "./ui/tree.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { linkTo, openApp, useAddress } from "./address.js";
import { useInfo, type App } from "./project.js";
import { useProblems } from "./use-checks.js";

type Folder = {
  path: string;
  name: string;
  folders: Folder[];
  apps: App[];
};

function treeOf(apps: App[]) {
  const root: Folder = { path: "", name: "", folders: [], apps: [] };
  const all = new Map([["", root]]);

  const folderAt = (path: string): Folder => {
    const had = all.get(path);
    if (had) return had;
    const cut = path.lastIndexOf("/");
    const made: Folder = {
      path,
      name: path.slice(cut + 1),
      folders: [],
      apps: [],
    };
    all.set(path, made);
    folderAt(path.slice(0, Math.max(cut, 0))).folders.push(made);
    return made;
  };

  for (const app of apps) folderAt(app.folder).apps.push(app);
  return root;
}

const inside = (folder: Folder): App[] => [
  ...folder.apps,
  ...folder.folders.flatMap(inside),
];

const above = (path: string) =>
  path.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/"));

function useClosed(project: string, current: string) {
  const key = `mountan-closed ${project}`;
  const [closed, setClosed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "[]") as string[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const path = above(current);
    setClosed((was) =>
      was.some((p) => path.includes(p))
        ? was.filter((p) => !path.includes(p))
        : was,
    );
  }, [current]);

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(closed));
    } catch {
      return;
    }
  }, [closed]);

  return [
    closed,
    (path: string, open: boolean) => {
      setClosed(open ? closed.filter((p) => p !== path) : [...closed, path]);
    },
  ] as const;
}

function useScroll(project: string, filtered: boolean) {
  const view = useRef<HTMLDivElement>(null);
  const key = `mountan-scroll ${project}`;

  useLayoutEffect(() => {
    const node = view.current;
    if (!node || filtered) return;

    const keep = () => {
      try {
        sessionStorage.setItem(key, String(node.scrollTop));
      } catch {}
    };

    try {
      node.scrollTop = Number(sessionStorage.getItem(key));
    } catch {}
    node
      .querySelector("[aria-current=page]")
      ?.scrollIntoView({ block: "nearest" });
    node.addEventListener("scroll", keep);
    return () => {
      node.removeEventListener("scroll", keep);
    };
  }, [key, filtered]);

  return view;
}

const MANY = 8;

export function AppTree({
  app: current,
  onPick,
}: {
  app: App;
  onPick?: () => void;
}) {
  const { project, apps } = useInfo();
  const problems = useProblems();
  useAddress();
  const [closed, setOpen] = useClosed(project, current.folder);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const words = query.trim().toLowerCase();
  const shown = words
    ? apps.filter((a) =>
        `${a.title} ${a.folder}/${a.name}`.toLowerCase().includes(words),
      )
    : apps;
  const root = treeOf(shown);
  const view = useScroll(project, !!words);
  const many = apps.length > MANY;

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key !== "k" || !(e.metaKey || e.ctrlKey) || !field.current) return;
      e.preventDefault();
      field.current.select();
    };

    addEventListener("keydown", press);
    return () => {
      removeEventListener("keydown", press);
    };
  }, []);

  const pick = (app: App) => {
    openApp(app.name);
    setQuery("");
    onPick?.();
  };

  const mark = (of: App[]) => {
    const { count, bad } = problems(of);
    if (!count) return null;
    return (
      <span className={bad ? "text-destructive" : "text-warn"}>
        {count}
        <span className="sr-only">
          {count === 1 ? " problem" : " problems"}
        </span>
      </span>
    );
  };

  const rows = (folder: Folder, level: number) => (
    <>
      {folder.folders.map((f) => {
        const open = !!words || !closed.includes(f.path);
        return (
          <TreeFolder
            key={f.path}
            level={level}
            label={f.name}
            open={open}
            mark={!open && mark(inside(f))}
            onOpenChange={(next) => {
              setOpen(f.path, next);
            }}
          >
            {rows(f, level + 1)}
          </TreeFolder>
        );
      })}
      {folder.apps.map((a) => (
        <TreeLink
          key={a.name}
          level={level}
          selected={a.name === current.name}
          mark={mark([a])}
          title={a.file}
          href={linkTo(a.name)}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            pick(a);
          }}
        >
          {a.title}
        </TreeLink>
      ))}
    </>
  );

  return (
    <div className={cn("flex min-h-0 flex-col", !many && "-mt-3")}>
      {many && (
        <Input
          ref={field}
          data-escape={words ? "" : undefined}
          aria-label="Find an app"
          placeholder="Find an app"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
            if (e.key === "Enter") {
              const first = [...root.folders.flatMap(inside), ...root.apps][0];
              if (words && first) pick(first);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              list.current?.querySelector<HTMLElement>("[data-level]")?.focus();
            }
          }}
        />
      )}
      <ScrollArea ref={list} view={view} className="-mx-3 flex-1">
        <div className={cn("px-3 pb-4", many ? "pt-2" : "pt-3")}>
          <Tree>{rows(root, 1)}</Tree>
          {!shown.length && (
            <p className="px-2 text-sm text-muted-foreground">
              No app has this in its name.
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

import { useMemo, useSyncExternalStore } from "react";
import { store } from "./store.js";
import { DEFAULT_SURFACE, STATES, SURFACES, type StateId } from "./surfaces.js";

const dark = matchMedia("(prefers-color-scheme: dark)");

export type Mode = "light" | "dark";

const stateIn = (wanted: string | null): StateId | "all" =>
  wanted === "all"
    ? "all"
    : (STATES.find(({ id }) => id === wanted)?.id ?? "normal");

const themeIn = (wanted: string | null): Mode =>
  wanted === "light" || wanted === "dark"
    ? wanted
    : dark.matches
      ? "dark"
      : "light";

const toolIn = (wanted: string | null) =>
  wanted === "all"
    ? "all"
    : (SURFACES.find(({ id }) => id === wanted) ?? DEFAULT_SURFACE).id;

export const at = () => {
  const [app, query] = location.hash.slice(1).split("?");
  const q = new URLSearchParams(query ?? "");
  return {
    app,
    on: toolIn(q.get("on")),
    state: stateIn(q.get("state")),
    theme: themeIn(q.get("theme")),
    width: Number(q.get("w")) || 0,
    tab: q.get("tab") ?? "data",
    panel: q.get("panel") === "on",
    q,
  };
};

const { tell, subscribe } = store();
let times = 0;

addEventListener("hashchange", tell);
dark.addEventListener("change", tell);

export function reopen() {
  times++;
  tell();
}

const hashOf = (app: string, q: URLSearchParams) =>
  `#${app}${q.size ? `?${q}` : ""}`;

export function linkTo(app: string) {
  const { q } = at();
  q.delete("x");
  return hashOf(app, q);
}

export function go(
  change: Record<string, string | null>,
  o: { app?: string; replace?: boolean } = {},
) {
  const { app, q } = at();
  for (const [k, v] of Object.entries(change))
    if (v === null) q.delete(k);
    else q.set(k, v);
  const next = hashOf(o.app ?? app, q);
  if (o.replace) {
    if (next === location.hash) return;
    history.replaceState(null, "", next);
    tell();
  } else if (next === location.hash) reopen();
  else location.hash = next;
}

export function openApp(app: string) {
  go({ x: null }, { app });
}

export function pickTool(on: string) {
  go({
    on,
    w: null,
    ...(on === "all" && at().state === "all" ? { state: null } : {}),
  });
}

export function pickState(state: string) {
  go({
    state: state === "normal" ? null : state,
    ...(state === "all" && at().on === "all" ? { on: null } : {}),
  });
}

export function useAddress() {
  const now = useSyncExternalStore(
    subscribe,
    () => `${times} ${dark.matches} ${location.hash}`,
  );
  return useMemo(() => ({ ...at(), times }), [now]);
}

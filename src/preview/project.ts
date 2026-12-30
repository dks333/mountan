import { useSyncExternalStore } from "react";
import type { z } from "zod";
import type { Example } from "../apps/schema.js";
import type { AgentId, AgentInfo, Sent } from "../cli/agents.js";
import type { sendSchema, taskSchema } from "../cli/schemas.js";
import type { AppInfo, Info } from "../cli/server.js";
import { at } from "./address.js";
import { store } from "./store.js";

export type App = AppInfo;

const { tell, subscribe } = store();

export const state: { info: Info; connected: boolean } = {
  info: { project: "", version: 0, error: null, apps: [], opened: {} },
  connected: true,
};

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const answer = await fetch(path, init);
  const body = (await answer.json()) as T & { error?: string };
  if (!answer.ok)
    throw new Error(body.error ?? `Request failed (${answer.status})`);
  return body;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

export async function act(task: z.input<typeof taskSchema>) {
  await post("/api/do", task);
}

export const listAgents = () => request<AgentInfo[]>("/api/agents");

export const send = (message: z.input<typeof sendSchema>) =>
  post<Sent>("/api/send", message);

export const removeFrom = (agent: AgentId) => post("/api/remove", { agent });

export async function refresh() {
  state.info = await request<Info>("/api/info");
  dropSaved();
  tell();
}

export const useInfo = () => useSyncExternalStore(subscribe, () => state.info);

export const useConnected = () =>
  useSyncExternalStore(subscribe, () => state.connected);

const PARTS = ["args", "data", "answers"] as const;

export type Edit = Pick<Example, (typeof PARTS)[number]>;

const edits = new Map<string, Edit>();
const PAUSE = 300;
let edition = 0;
let settled = 0;
let settling: ReturnType<typeof setTimeout>;

const editKey = (app: App, name: string) => `${app.name} ${name}`;

export const useEdition = () => useSyncExternalStore(subscribe, () => edition);

export const useSettledEdition = () =>
  useSyncExternalStore(subscribe, () => settled);

export function edit(app: App, name: string, change: Edit | null) {
  const key = editKey(app, name);
  if (change) edits.set(key, { ...edits.get(key), ...change });
  else edits.delete(key);
  edition++;
  clearTimeout(settling);
  settling = setTimeout(() => {
    settled = edition;
    tell();
  }, PAUSE);
  tell();
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

function changedParts(app: App, name: string) {
  const change = edits.get(editKey(app, name));
  return PARTS.filter(
    (part) => change?.[part] && !same(change[part], app.examples[name]?.[part]),
  );
}

function dropSaved() {
  for (const app of state.info.apps)
    for (const name of Object.keys(app.examples))
      if (!changedParts(app, name).length) edits.delete(editKey(app, name));
}

export type Sample = {
  name: string;
  example: Example;
  changed: ReturnType<typeof changedParts>;
};

export function exampleOf(app: App): Sample {
  const wanted = at().q.get("x");
  const name =
    wanted !== null && Object.hasOwn(app.examples, wanted)
      ? wanted
      : (Object.keys(app.examples)[0] ?? "");
  const change = edits.get(editKey(app, name));
  return {
    name,
    example: { ...app.examples[name], ...change },
    changed: changedParts(app, name),
  };
}

export function follow() {
  let gone: ReturnType<typeof setTimeout> | undefined;
  let lost = false;

  const connected = (is: boolean) => {
    if (state.connected === is) return;
    state.connected = is;
    tell();
  };

  const events = new EventSource("/api/events");
  events.onmessage = () => void refresh();
  events.onerror = () => {
    lost = true;
    clearTimeout(gone);
    gone = setTimeout(() => {
      connected(false);
    }, 1500);
  };
  events.onopen = () => {
    clearTimeout(gone);
    connected(true);
    if (lost) void refresh();
    lost = false;
  };
}

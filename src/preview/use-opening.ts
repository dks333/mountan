import { useReducer } from "react";
import type { Note } from "./open-view.js";

export type Entry = Note & { id: number };

export type Opening = {
  key: string;
  entries: Entry[];
  failure: string | null;
};

export type OpeningEvent =
  { type: "note"; note: Note } | { type: "failed"; message: string };

const MOST = 100;

const fresh = (key: string): Opening => ({ key, entries: [], failure: null });

function next(
  before: Opening,
  { key, event }: { key: string; event: OpeningEvent },
): Opening {
  const now = before.key === key ? before : fresh(key);
  if (event.type === "failed") return { ...now, failure: event.message };
  const { note } = event;
  const { entries } = now;
  if (
    note.bad &&
    entries.some((e) => e.kind === note.kind && e.text === note.text)
  )
    return now;
  const id = (entries.at(-1)?.id ?? 0) + 1;
  return { ...now, entries: [...entries, { ...note, id }].slice(-MOST) };
}

export function useOpening(key: string) {
  const [state, dispatch] = useReducer(next, key, fresh);
  return {
    opening: state.key === key ? state : fresh(key),
    tell: (event: OpeningEvent) => {
      dispatch({ key, event });
    },
  };
}

import type { Row, Scalar } from "./shape.js";

export type Spot = { row: number; column: number };

const MOVES: Record<string, [row: number, column: number] | undefined> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

const within = (at: number, count: number) =>
  Math.min(count - 1, Math.max(0, at));

export function moved(
  { row, column }: Spot,
  key: string,
  rows: number,
  columns: number,
): Spot | null {
  if (key === "Home") return { row, column: 0 };
  if (key === "End") return { row, column: columns - 1 };
  const move = MOVES[key];
  if (!move) return null;
  return {
    row: within(row + move[0], rows),
    column: within(column + move[1], columns),
  };
}

export function tabbed(
  { row, column }: Spot,
  back: boolean,
  rows: number,
  columns: number,
): Spot | null {
  const at = row * columns + column + (back ? -1 : 1);
  if (at < 0 || at >= rows * columns) return null;
  return { row: Math.floor(at / columns), column: at % columns };
}

export function scalarFrom(text: string, like: Scalar): Scalar | undefined {
  if (typeof like === "number") {
    const number = Number(text.trim().replaceAll(",", ""));
    return text.trim() && Number.isFinite(number) ? number : undefined;
  }
  if (typeof like === "boolean") {
    const word = text.trim().toLowerCase();
    return word === "true" ? true : word === "false" ? false : undefined;
  }
  return text;
}

export function pasted(
  rows: Row[],
  columns: [key: string, like: Scalar][],
  { row, column }: Spot,
  text: string,
): Row[] {
  const lines = text
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .map((line) => line.split("\t"));
  const next = [...rows];
  lines.forEach((cells, down) => {
    const at = row + down;
    const changed = { ...(next[at] ?? rows.at(-1)) };
    cells.forEach((cell, across) => {
      const [key, like] = columns[column + across] ?? [];
      if (key === undefined) return;
      const value = scalarFrom(cell, like ?? null);
      if (value !== undefined) changed[key] = value;
    });
    next[at] = changed;
  });
  return next;
}

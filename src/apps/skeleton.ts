import type { Skeleton } from "../boot.js";
import type { App } from "./schema.js";

const SIZE_LIMIT = 32 * 1024;
const ROW_LIMIT = 100;
const LETTERS = "aeinorstu";

const TIME = /^\d{4}-\d\d(-\d\d([T ][\d:.,+Z-]*)?)?$/;
const TIME_KEY =
  /^(t|ts|time|date|timestamp)$|_(at|time|date)$|(At|Time|Date)$/;
const ID_KEY = /(^|_)id$|[a-z]I[dD]$/;
const ADDRESS = /^([a-z][a-z\d+.-]*:|\/\/)\S+$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isTime = (key: string, value: number) =>
  TIME_KEY.test(key) && value > 9e8;

const isNumber = (value: unknown): value is number => typeof value === "number";

function random() {
  let seed = 7;
  return (below: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % below;
  };
}

const rounded = (value: number) => Number(value.toPrecision(1));

const isSorted = (numbers: readonly number[]) =>
  [1, -1].some((sign) =>
    numbers.every(
      (n, index) => !index || sign * (n - (numbers[index - 1] ?? n)) >= 0,
    ),
  );

function redraw(numbers: readonly number[], phase: number): number[] {
  if (numbers.length < 6 || isSorted(numbers)) return numbers.map(rounded);
  const top = numbers.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  const whole = numbers.every(Number.isInteger);
  if (whole && top < 10) return [...numbers];
  const least = numbers.reduce((a, b) => Math.min(a, b), Infinity);
  const low = Math.max(0.05, Math.round((least / top) * 10) / 10);
  return numbers.map((_, index) => {
    const share =
      0.5 +
      0.32 * Math.sin(index * 0.9 + phase) +
      0.18 * Math.sin(index * 2.3 + phase);
    const value = rounded(top) * (low + (1 - low) * share);
    return whole ? Math.round(value) : Number(value.toPrecision(3));
  });
}

function masker(known: string) {
  const words = new Set(known.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu));
  const given = new Map<string, string>();
  const used = new Set<string>();
  const next = random();
  let ids = 0;
  let columns = 0;

  const isKnown = (text: string) =>
    [`"`, `'`, "`"].some((quote) => known.includes(quote + text + quote));

  const letter = (char: string) => {
    if (/\p{N}/u.test(char)) return String(1 + next(9));
    if (char.charCodeAt(0) > 0x2e7f)
      return String.fromCharCode(0x4e00 + next(800));
    const plain = LETTERS[next(LETTERS.length)] ?? "a";
    return char === char.toLowerCase() ? plain : plain.toUpperCase();
  };

  const text = (value: string): string => {
    if (!value.trim() || TIME.test(value) || isKnown(value)) return value;
    const had = given.get(value);
    if (had !== undefined) return had;

    const draw = () =>
      ADDRESS.test(value)
        ? `data:,${"x".repeat(8).replace(/x/g, letter)}`
        : value.replace(/[\p{L}\p{N}]/gu, letter);

    let made = draw();
    for (let tries = 0; used.has(made) && tries < 50; tries++) made = draw();
    used.add(made);
    given.set(value, made);
    return made;
  };

  const id = (value: number) => {
    const had = given.get(String(value));
    if (had !== undefined) return Number(had);
    const made = ++ids;
    given.set(String(value), String(made));
    return made;
  };

  const number = (value: number, key: string) =>
    ID_KEY.test(key) ? id(value) : isTime(key, value) ? value : rounded(value);

  const column = (list: readonly unknown[], key: string): unknown[] => {
    const numbers = list.filter(isNumber);
    if (
      !numbers.length ||
      !list.every((one) => one == null || isNumber(one)) ||
      ID_KEY.test(key) ||
      numbers.every((one) => isTime(key, one))
    )
      return list.map((one) => mask(one, key));
    const drawn = redraw(numbers, columns++ * 1.7).values();
    return list.map((one) => (isNumber(one) ? drawn.next().value : one));
  };

  const mask = (value: unknown, key = ""): unknown => {
    if (typeof value === "string") return text(value);
    if (typeof value === "number") return number(value, key);
    if (Array.isArray(value)) {
      const list: unknown[] = value.slice(0, ROW_LIMIT);
      if (!list.length || !list.every(isRecord)) return column(list, key);
      const names = [...new Set(list.flatMap((row) => Object.keys(row)))];
      const masked = new Map(
        names.map((name) => [
          name,
          column(
            list.map((row) => row[name]),
            name,
          ),
        ]),
      );
      return list.map((row, index) =>
        Object.fromEntries(
          Object.keys(row).map((name) => [
            words.has(name) ? name : text(name),
            masked.get(name)?.[index],
          ]),
        ),
      );
    }
    if (isRecord(value))
      return Object.fromEntries(
        Object.entries(value).map(([name, inner]) => [
          words.has(name) ? name : text(name),
          mask(inner, name),
        ]),
      );
    return value;
  };

  return mask;
}

export function skeletonOf(app: App, script = ""): Skeleton | undefined {
  const first = Object.values(app.examples).at(0);
  if (!first?.data) return undefined;
  const mask = masker(`${JSON.stringify(app.title)}\n${script}`);
  const made: Skeleton = {
    data: mask(first.data) as Skeleton["data"],
    args: mask(first.args ?? {}) as Skeleton["args"],
  };
  return JSON.stringify(made).length > SIZE_LIMIT ? undefined : made;
}

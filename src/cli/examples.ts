import { isDeepStrictEqual } from "node:util";
import {
  NotPlain,
  Reader,
  writeKey,
  writeValue,
  type Body,
  type Style,
} from "../apps/literal.js";
import type { Example } from "../apps/schema.js";

type Examples = Record<string, Example>;

const PARTS = ["args", "data", "answers"] as const;

export type Part = (typeof PARTS)[number];

export type Writable = { fresh: boolean; parts: Record<string, Part[]> };

type Change = { from: number; to: number; text: string };

const last = <T extends { key: string | null }>(entries: T[], key: string) =>
  entries.findLast((entry) => entry.key === key);

function appIn(source: string): Body {
  for (const { index, 0: found } of source.matchAll(/\bdefineApp\s*\(/g))
    try {
      const body = new Reader(source, index + found.length).body();
      if (last(body.entries, "tool")) return body;
    } catch (error) {
      if (!(error instanceof NotPlain)) throw error;
    }
  throw new NotPlain("no app");
}

function bodyAt(source: string, body: Body, key: string) {
  const entry = last(body.entries, key);
  return entry && new Reader(source, entry.from).body();
}

function exampleAt(source: string, all: Body, name: string) {
  try {
    return bodyAt(source, all, name);
  } catch {
    return undefined;
  }
}

function isPlain(source: string, body: Body, part: Part, example: Example) {
  const entry = last(body.entries, part);
  if (!entry)
    return example[part] === undefined && body.entries.every(({ key }) => key);
  try {
    const value = new Reader(source, entry.from).value(entry.to);
    return isDeepStrictEqual(value, example[part]);
  } catch {
    return false;
  }
}

function plainParts(
  source: string,
  all: Body | undefined,
  name: string,
  example: Example,
): Part[] {
  const body = all && exampleAt(source, all, name);
  return body
    ? PARTS.filter((part) => isPlain(source, body, part, example))
    : [];
}

export function writable(source: string, examples: Examples): Writable {
  try {
    const app = appIn(source);
    const all = bodyAt(source, app, "examples");
    return {
      fresh: !Object.keys(examples).length,
      parts: Object.fromEntries(
        Object.entries(examples).map(([name, example]) => [
          name,
          plainParts(source, all, name, example),
        ]),
      ),
    };
  } catch {
    return { fresh: false, parts: {} };
  }
}

const indentAt = (source: string, at: number) =>
  /^[ \t]*/.exec(source.slice(source.lastIndexOf("\n", at - 1) + 1))![0];

const columnAt = (source: string, at: number) =>
  at - source.lastIndexOf("\n", at - 1) - 1;

function styleOf(source: string, app: Body): Style {
  const outer = indentAt(source, app.from);
  const inner = indentAt(source, app.entries[0].start);
  return {
    step: inner.length > outer.length ? inner.slice(outer.length) : "  ",
    quote: /\bfrom '/.test(source) ? "'" : '"',
  };
}

function add(
  source: string,
  body: Body,
  key: string,
  value: unknown,
  style: Style,
): Change {
  const outer = indentAt(source, body.from);
  const indent = outer + style.step;
  const name = `${writeKey(key, style)}: `;
  const text = `${indent}${name}${writeValue(value, style, indent, indent.length + name.length)},\n`;
  const end = body.to - 1;
  const inside = source.slice(body.from + 1, end);
  const before = body.entries.at(-1);
  const comma =
    before && !/^\s*,/.test(source.slice(before.to, end)) ? "," : "";
  if (comma)
    return {
      from: before!.to,
      to: end,
      text: `,${source.slice(before!.to, end).trimEnd()}\n${text}${outer}`,
    };
  return {
    from: body.from + 1 + inside.trimEnd().length,
    to: end,
    text: `\n${text}${outer}`,
  };
}

function apply(source: string, changes: Change[]) {
  let out = source;
  for (const { from, to, text } of changes.toSorted((a, b) => b.from - a.from))
    out = out.slice(0, from) + text + out.slice(to);
  return out;
}

const COPY = "Copy it, and change the file yourself";

export function saveExample(
  written: string,
  examples: Examples,
  { name, example }: { name: string; example: Example },
): string {
  const windows = written.includes("\r\n");
  const source = windows ? written.replaceAll("\r\n", "\n") : written;

  const finish = (changes: Change[]) => {
    const out = apply(source, changes);
    return windows ? out.replaceAll("\n", "\r\n") : out;
  };

  const can = writable(source, examples);
  const known = Object.hasOwn(examples, name);
  if (known ? !can.parts[name]?.length : !can.fresh)
    throw new Error(`The example is not written out in the file. ${COPY}`);
  const app = appIn(source);
  const style = styleOf(source, app);
  const all = bodyAt(source, app, "examples");

  if (!known)
    return finish([
      all
        ? add(source, all, name, example, style)
        : add(source, app, "examples", { [name]: example }, style),
    ]);

  const before = examples[name];
  const body = all && exampleAt(source, all, name);
  if (!body) throw new Error(`${name} is not written out in the file. ${COPY}`);
  const changed = PARTS.filter(
    (part) =>
      example[part] !== undefined &&
      !isDeepStrictEqual(example[part], before[part]),
  );
  for (const part of changed)
    if (!can.parts[name].includes(part))
      throw new Error(
        `The ${part} of ${name} is computed, has comments, or was just changed in the file. ${COPY}`,
      );
  const missing = changed.filter((part) => !last(body.entries, part));
  if (missing.length > 1)
    return saveExample(
      saveExample(written, examples, {
        name,
        example: { [missing[0]]: example[missing[0]] },
      }),
      {
        ...examples,
        [name]: { ...before, [missing[0]]: example[missing[0]] },
      },
      { name, example },
    );
  return finish(
    changed.map((part) => {
      const entry = last(body.entries, part);
      if (!entry) return add(source, body, part, example[part], style);
      return {
        from: entry.from,
        to: entry.to,
        text: writeValue(
          example[part],
          style,
          indentAt(source, entry.from),
          columnAt(source, entry.from),
        ),
      };
    }),
  );
}

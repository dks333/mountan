export type Token = {
  kind: "key" | "string" | "number" | "word" | "mark" | "space" | "wrong";
  text: string;
  at: number;
};

const PARTS =
  /(\s+)|("(?:[^"\\\n]|\\.)*")(?=(\s*:)?)|(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.])|((?:true|false|null)\b)|([{}[\],:])|("(?:[^"\\\n]|\\.)*|[^\s{}[\],:"]+|.)/gy;

export function tokensOf(text: string): Token[] {
  return [...text.matchAll(PARTS)].map((part) => {
    const [found, space, string, colon, number, word, mark] = part;
    const kind = space
      ? "space"
      : string
        ? colon
          ? "key"
          : "string"
        : number
          ? "number"
          : word
            ? "word"
            : mark
              ? "mark"
              : "wrong";
    return { kind, text: found, at: part.index };
  });
}

export type Mistake = { at: number; length: number; message: string };

export function mistakeIn(text: string): Mistake | null {
  const tokens = tokensOf(text).filter(({ kind }) => kind !== "space");
  let next = 0;

  const fail = (message: string): never => {
    const token = tokens[next];
    const before = tokens[next - 1];
    const at = token?.at ?? (before ? before.at + before.text.length - 1 : 0);
    throw Object.assign(new SyntaxError(message), {
      at,
      length: token?.text.length ?? 1,
    });
  };

  const is = (text: string) =>
    tokens[next]?.kind === "mark" && tokens[next]?.text === text;

  const list = (end: string, one: () => void) => {
    next++;
    if (is(end)) {
      next++;
      return;
    }
    for (;;) {
      one();
      if (is(end)) {
        next++;
        return;
      }
      if (!is(","))
        fail(
          tokens[next]
            ? `A comma or ${end} is missing before this`
            : `${end} is missing at the end`,
        );
      next++;
      if (is(end)) {
        next--;
        fail("There is a comma too many here");
      }
    }
  };

  const value = () => {
    const token = tokens[next];
    if (is("{"))
      list("}", () => {
        const { kind } = tokens[next] ?? {};
        if (kind !== "key" && kind !== "string")
          fail("A name in double quotes has to be here");
        next++;
        if (!is(":")) fail("A colon is missing after the name");
        next++;
        value();
      });
    else if (is("[")) list("]", value);
    else if (token && ["string", "key", "number", "word"].includes(token.kind))
      next++;
    else if (token?.text.startsWith('"'))
      fail("The closing double quote is missing");
    else if (token?.kind === "wrong") fail("Text has to be in double quotes");
    else fail("A value is missing here");
  };

  try {
    value();
    if (tokens[next]) fail("Nothing can follow the end");
    JSON.parse(text);
    return null;
  } catch (e) {
    const { at = 0, length = 1, message } = e as Partial<Mistake> & Error;
    return { at, length, message };
  }
}

export const lineAt = (text: string, at: number) =>
  text.slice(0, at).split("\n").length;

type Edit = { from: number; to: number; insert: string; caret: number };

const PAIRS: Record<string, string> = { "{": "}", "[": "]", '"': '"' };
const STEP = "  ";

export function editFor(
  text: string,
  from: number,
  to: number,
  key: string,
  shift = false,
): Edit | null {
  const before = text[from - 1] ?? "";
  const after = text[to] ?? "";
  const start = text.lastIndexOf("\n", from - 1) + 1;

  if (key === "Tab") {
    const end = text.indexOf("\n", to);
    const lines = text.slice(start, end < 0 ? text.length : end);
    if (!shift && from === to)
      return { from, to, insert: STEP, caret: from + STEP.length };
    const insert = shift
      ? lines.replaceAll(/^ {1,2}/gm, "")
      : lines.replaceAll(/^/gm, STEP);
    return {
      from: start,
      to: start + lines.length,
      insert,
      caret: Math.max(start, to + insert.length - lines.length),
    };
  }

  if (key === "Enter") {
    const indent = /^ */.exec(text.slice(start, from))?.[0] ?? "";
    const opens = before === "{" || before === "[";
    const inside = `\n${indent}${opens ? STEP : ""}`;
    const closes = opens && after === PAIRS[before] ? `\n${indent}` : "";
    return { from, to, insert: inside + closes, caret: from + inside.length };
  }

  if (key === "Backspace")
    return from === to && before in PAIRS && PAIRS[before] === after
      ? { from: from - 1, to: to + 1, insert: "", caret: from - 1 }
      : null;

  if (from === to && key === after && '}]"'.includes(key) && before !== "\\")
    return { from, to, insert: "", caret: from + 1 };

  const close = PAIRS[key];
  if (!close || (key === '"' && /[\w"\\]/.test(before))) return null;
  if (from === to && after && !/[\s,}\]]/.test(after)) return null;
  const inner = text.slice(from, to);
  return {
    from,
    to,
    insert: key + inner + close,
    caret: from + 1 + inner.length,
  };
}

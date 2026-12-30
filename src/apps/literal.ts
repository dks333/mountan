type Entry = {
  key: string | null;
  start: number;
  from: number;
  to: number;
};

export type Body = { from: number; to: number; entries: Entry[] };

const WORD = /[\p{ID_Start}$_][\p{ID_Continue}$]*/uy;
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\w.])/y;
const GAP = /(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)+/y;
const BLANK = /\s*/y;
const VALUE_BEFORE = /[\w$)\]"'`]$/;
const SIMPLE: Record<string, string> = {
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  f: "\f",
  v: "\v",
  0: "\0",
};
const WORDS: Record<string, unknown> = { true: true, false: false, null: null };

export class NotPlain extends Error {}

const stop = (why: string): never => {
  throw new NotPlain(why);
};

export class Reader {
  constructor(
    private readonly source: string,
    private at = 0,
  ) {}

  private take(pattern: RegExp) {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.source)?.[0];
    if (found === undefined) return null;
    this.at += found.length;
    return found;
  }

  private is(text: string) {
    return this.source.startsWith(text, this.at);
  }

  private eat(text: string) {
    if (!this.is(text)) return false;
    this.at += text.length;
    return true;
  }

  private text() {
    const quote = this.source[this.at++];
    let out = "";
    for (;;) {
      const c = this.source[this.at++];
      if (c === undefined || c === "\n") return stop("an open text");
      if (c === quote) return out;
      if (c !== "\\") {
        out += c;
        continue;
      }
      const code = this.take(/x[\da-f]{2}|u[\da-f]{4}|u\{[\da-f]+\}/iy);
      if (code) {
        out += String.fromCodePoint(parseInt(code.replace(/[xu{}]/gi, ""), 16));
        continue;
      }
      const next = this.source[this.at++];
      if (next !== "\n") out += SIMPLE[next] ?? next;
    }
  }

  private template() {
    this.at++;
    while (!this.eat("`")) {
      if (this.at >= this.source.length) stop("an open template");
      if (this.eat("${")) {
        do this.skip();
        while (this.eat(","));
        if (!this.eat("}")) stop("an open template");
      } else this.at += this.is("\\") ? 2 : 1;
    }
  }

  private skip() {
    let depth = 0;
    let end = this.at;
    for (;;) {
      this.take(GAP);
      const c = this.source[this.at];
      if (c === undefined) return stop("the end of the file");
      if (depth === 0 && ",)]}".includes(c)) return end;
      if (c === '"' || c === "'") this.text();
      else if (c === "`") this.template();
      else {
        if (c === "/" && !VALUE_BEFORE.test(this.source.slice(0, end)))
          stop("a regular expression");
        if ("([{".includes(c)) depth++;
        if (")]}".includes(c)) depth--;
        this.at++;
      }
      end = this.at;
    }
  }

  private key() {
    if (this.is('"') || this.is("'")) return this.text();
    return this.take(WORD) ?? this.take(/\d+/y);
  }

  body(): Body {
    this.take(GAP);
    const from = this.at;
    if (!this.eat("{")) stop("no object");
    const entries: Entry[] = [];
    for (;;) {
      this.take(GAP);
      const start = this.at;
      if (this.eat("}")) return { from, to: this.at, entries };
      const key = this.key();
      this.take(GAP);
      const named = key !== null && this.eat(":");
      if (named) this.take(BLANK);
      const valueFrom = named ? this.at : start;
      const to = this.skip();
      entries.push({
        key,
        start,
        from: valueFrom,
        to,
      });
      if (!this.eat(",") && !this.is("}")) stop("an unexpected sign");
    }
  }

  private list<T>(close: string, item: () => T) {
    const items: T[] = [];
    for (;;) {
      this.take(BLANK);
      if (this.eat(close)) return items;
      items.push(item());
      this.take(BLANK);
      if (!this.eat(",") && !this.is(close)) stop("something computed");
    }
  }

  private plain(): unknown {
    this.take(BLANK);
    if (this.is('"') || this.is("'")) return this.text();
    if (this.eat("[")) return this.list("]", () => this.plain());
    if (this.eat("{"))
      return Object.fromEntries(
        this.list("}", () => {
          const key = this.key();
          this.take(BLANK);
          if (key === null || !this.eat(":")) return stop("something computed");
          return [key, this.plain()] as const;
        }),
      );
    const number = this.take(NUMBER);
    if (number !== null) return Number(number);
    const word = this.take(WORD) ?? "";
    return Object.hasOwn(WORDS, word)
      ? WORDS[word]
      : stop("something computed");
  }

  value(to: number) {
    const value = this.plain();
    return this.at === to ? value : stop("something computed");
  }
}

const WIDTH = 80;
const PLAIN_KEY = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

export type Style = { step: string; quote: string };

export function writeText(text: string, { quote }: Style) {
  const json = JSON.stringify(text);
  if (quote === '"' || text.includes("'")) return json;
  return `'${json.slice(1, -1).replaceAll('\\"', '"')}'`;
}

export const writeKey = (key: string, style: Style) =>
  PLAIN_KEY.test(key) && key !== "__proto__" ? key : writeText(key, style);

export function writeValue(
  value: unknown,
  style: Style,
  indent: string,
  column: number,
): string {
  if (typeof value === "string") return writeText(value, style);
  if (!Array.isArray(value) && !isObject(value)) return JSON.stringify(value);
  const list = Array.isArray(value);
  const items = list
    ? value.map((item: unknown) => ["", item] as const)
    : Object.entries(value).map(
        ([key, item]) => [`${writeKey(key, style)}: `, item] as const,
      );
  if (!items.length) return list ? "[]" : "{}";
  const flat = items.map(
    ([key, item]) => key + writeValue(item, style, "", -Infinity),
  );
  const line = list ? `[${flat.join(", ")}]` : `{ ${flat.join(", ")} }`;
  const tall =
    list &&
    items.length > 1 &&
    value.every((item) => isObject(item) && Object.keys(item).length > 1);
  if (column === -Infinity || (!tall && column + line.length < WIDTH))
    return line;
  const inner = indent + style.step;
  const lines = items.map(
    ([key, item]) =>
      `${inner}${key}${writeValue(item, style, inner, inner.length + key.length)},\n`,
  );
  return `${list ? "[" : "{"}\n${lines.join("")}${indent}${list ? "]" : "}"}`;
}

import { expect, test } from "vitest";
import { editFor, lineAt, mistakeIn, tokensOf } from "../ui/lib/json.js";

const typed = (text: string, key: string, shift = false) => {
  const from = text.indexOf("|");
  const plain = text.replace("|", "");
  const edit = editFor(plain, from, from, key, shift);
  if (!edit) return null;
  const { from: a, to, insert, caret } = edit;
  const next = plain.slice(0, a) + insert + plain.slice(to);
  return `${next.slice(0, caret)}|${next.slice(caret)}`;
};

test("every character is kept, and names differ from values", () => {
  const text = '{ "a": ["b", -1.5e3, null], c: "d\\"" }';
  const tokens = tokensOf(text);
  expect(tokens.map((token) => token.text).join("")).toBe(text);
  const kinds = tokens
    .filter(({ kind }) => !["space", "mark"].includes(kind))
    .map(({ kind, text }) => `${kind} ${text}`);
  expect(kinds).toEqual([
    'key "a"',
    'string "b"',
    "number -1.5e3",
    "word null",
    "wrong c",
    'string "d\\""',
  ]);
});

test("a mistake is found where it is", () => {
  const found = (text: string) => {
    const mistake = mistakeIn(text);
    return mistake && [lineAt(text, mistake.at), mistake.message];
  };

  expect(found('{ "a": [1, { "b": true }], "c": "" }')).toBe(null);
  expect(found('{\n  "a": 1\n  "b": 2\n}')).toEqual([
    3,
    "A comma or } is missing before this",
  ]);
  expect(found('{\n  "a": 1,\n}')).toEqual([
    2,
    "There is a comma too many here",
  ]);
  expect(found('{ "a": Ada }')).toEqual([1, "Text has to be in double quotes"]);
  expect(found('{ "a": "Ada }')).toEqual([
    1,
    "The closing double quote is missing",
  ]);
  expect(found('{ "a": [1, 2')).toEqual([1, "] is missing at the end"]);
  expect(found("")).toEqual([1, "A value is missing here"]);
  expect(found("{} {}")).toEqual([1, "Nothing can follow the end"]);
});

test("typing keeps the indentation and closes brackets", () => {
  expect(typed("{|}", "Enter")).toBe("{\n  |\n}");
  expect(typed('  "a": 1,|', "Enter")).toBe('  "a": 1,\n  |');
  expect(typed("|", "[")).toBe("[|]");
  expect(typed("[|]", "]")).toBe("[]|");
  expect(typed("[|]", "Backspace")).toBe("|");
  expect(typed('"a|', '"')).toBe(null);
  expect(typed("|abc", "{")).toBe(null);
  expect(typed("a|", "Tab")).toBe("a  |");
  expect(typed("    a|", "Tab", true)).toBe("  a|");
});

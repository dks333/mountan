import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { saveExample, writable } from "../examples.js";

const file = (name: string) =>
  readFileSync(`examples/mcp-apps/${name}.tsx`, "utf8");

const usage = {
  "One member over": {
    prompt: "Why does the design team keep hitting its limit?",
    args: { team: "design" },
    data: {
      team: "design",
      limit: 800,
      members: [
        { name: "Ada", calls: 1240 },
        { name: "Lin", calls: 610 },
        { name: "Sol", calls: 340 },
      ],
    },
    answers: { set_team_limit: { limit: 1300 } },
  },
};
const from = "One member over";
const { data } = usage[from];

test("a save changes only the value that changed", () => {
  const source = file("team-usage");
  const lines = data.members.map((m) =>
    m.name === "Ada" ? { ...m, calls: 7 } : m,
  );
  expect(
    saveExample(source, usage, {
      name: from,
      example: { ...usage[from], data: { ...data, members: lines } },
    }),
  ).toBe(source.replace("calls: 1240", "calls: 7"));
  expect(saveExample(source, usage, { name: from, example: usage[from] })).toBe(
    source,
  );
});

test("computed data is never replaced", () => {
  const source = file("failed-requests");
  const examples = {
    "A short outage": { args: { range: "6h" }, data: { points: [1] } },
  };
  expect(writable(source, examples)).toEqual({
    fresh: false,
    parts: { "A short outage": ["args", "answers"] },
  });

  expect(() =>
    saveExample(source, examples, {
      name: "A short outage",
      example: { data: { points: [2] } },
    }),
  ).toThrow(/computed/);
});

const small = (examples: string, quote = '"') =>
  `import { defineApp } from ${quote}mountan${quote};\nexport const app = defineApp({\n  title: ${quote}It${quote},\n  tool: ${quote}get_it${quote},${examples}\n});\n`;

const save = (
  source: string,
  examples: object,
  name: string,
  example: object,
) =>
  saveExample(source, examples as never, {
    name,
    example,
  });

test("missing parts and a missing list of examples are added", () => {
  expect(save(small(""), {}, "One", { data: { a: 1 } })).toBe(
    small("\n  examples: { One: { data: { a: 1 } } },"),
  );
  expect(
    save(small("\n  examples: { One: {} }"), { One: {} }, "One", {
      args: { b: "x" },
      data: { a: [] },
    }),
  ).toMatch(/One: \{\s+args: \{ b: "x" \},\s+data: \{ a: \[\] \},\s+\}/);
});

test("quotes and line ends stay as they are in the file", () => {
  const source = small(
    "\n  examples: {\n    One: { data: { a: 'x' } },\n  },",
    "'",
  ).replaceAll("\n", "\r\n");
  const one = { One: { data: { a: "x" } } };
  expect(save(source, one, "One", { data: { a: 'say "hi"' } })).toBe(
    source.replace("'x'", `'say "hi"'`),
  );
});

test("what cannot be read is left alone", () => {
  const one = { One: { data: { a: 1 } } };
  for (const examples of [
    "\n  examples,",
    "\n  examples: { ...shared },",
    "\n  examples: { One: { data: { a: 1 /* why */ } } },",
    "\n  examples: { One: { data: { a: one } } },",
    "\n  examples: { One: { data: { a: 1 } as Data } },",
    "\n  examples: { One: { data: { a: 2 } } },",
    "\n  examples: { One: make({ a: 1 }) },",
  ])
    expect(() => save(small(examples), one, "One", { data: { a: 5 } })).toThrow(
      /file/,
    );
  expect(writable("export const app = make();", one)).toEqual({
    fresh: false,
    parts: {},
  });
  const tricky = small(
    "\n  title: `a ${b ? `}` : '{'}`, // examples: {\n  examples: { One: { data: { a: 1 } } },",
  );
  expect(save(tricky, one, "One", { data: { a: 5 } })).toBe(
    tricky.replace("a: 1", "a: 5"),
  );
});

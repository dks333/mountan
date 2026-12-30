import { expect, test } from "vitest";
import { answerTo, dataIn, unchangedIn, valuesIn } from "../sample.js";

const first = {
  args: { team: "design", range: "6h" },
  data: { rows: [{ name: "Ada", at: "2026-01-12" }], limit: 800 },
  answers: { set_limit: { limit: 1300, saved: true } },
};
const week = { args: { team: "design", range: "7d" }, data: { limit: 9 } };
const app = { tool: "get_usage", examples: { first, week } };

const ask = (name: string, args = {}, state: "normal" | "error" = "normal") =>
  answerTo(app, first, state, name, args);

test("a state changes only what it is about", () => {
  expect(dataIn("normal", first)).toBe(first.data);
  expect(dataIn("empty", first)).toEqual({ rows: [], limit: 800 });
});

test("the app's own tool answers with the example that has these arguments", () => {
  expect(ask("get_usage", { range: "7d" }).structuredContent).toEqual({
    limit: 9,
  });
  expect(ask("get_usage", { range: "1y" }).structuredContent).toBe(first.data);
});

test("another tool answers from the example, with what the view sent", () => {
  expect(ask("set_limit", { limit: 50, team: "x" }).structuredContent).toEqual({
    limit: 50,
    saved: true,
  });
  const { isError, content } = ask("delete_team");
  expect(isError).toBe(true);
  expect(content[0].text).toMatch(/no answer for delete_team/);
  expect(ask("get_usage", {}, "error").isError).toBe(true);
});

test("pasted data is an object, or the structured part of a whole result", () => {
  expect(valuesIn('{"a":1}')).toEqual({ a: 1 });
  expect(valuesIn('{"content":[],"structuredContent":{"a":1}}')).toEqual({
    a: 1,
  });
  expect(() => valuesIn("[1]")).toThrow(/object/);
  expect(() => valuesIn("{")).toThrow();
});

test("a state without anything to change says so", () => {
  expect(unchangedIn("empty", week)).toBe(true);
  expect(unchangedIn("empty", first)).toBe(false);
  expect(unchangedIn("normal", week)).toBe(false);
});

import type { Example } from "../apps/schema.js";
import type { StateId } from "./surfaces.js";
import { isValues, type Values } from "./ui/lib/shape.js";

export type ToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent?: Values;
  isError?: boolean;
};

function emptied(value: unknown): unknown {
  if (Array.isArray(value)) return [];
  return isValues(value) ? withoutLists(value) : value;
}

const withoutLists = (values: Values): Values =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, emptied(v)]));

export const dataIn = (state: StateId, { data = {} }: Example): Values =>
  state === "empty" ? withoutLists(data) : data;

export const failed = (text: string): ToolResult => ({
  isError: true,
  content: [{ type: "text", text }],
});

export const answered = (data: Values): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  structuredContent: data,
});

export const unchangedIn = (state: StateId, example: Example) =>
  state === "empty" && same(dataIn(state, example), example.data ?? {});

export function valuesIn(text: string): Values {
  const value: unknown = JSON.parse(text);
  if (!isValues(value)) throw new Error("It has to be an object, { ... }");
  const { structuredContent } = value;
  return isValues(structuredContent) ? structuredContent : value;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

export function answerTo(
  app: { tool: string; examples: Record<string, Example> },
  current: Example,
  state: StateId,
  name: string,
  args: Values,
): ToolResult {
  if (state === "error") return failed("503: Service unavailable");
  if (name === app.tool) {
    const match = Object.values(app.examples).find(
      (example) =>
        example.data &&
        Object.entries(args).every(([k, v]) => same(example.args?.[k], v)),
    );
    return answered(dataIn(state, match ?? current));
  }
  const answer = current.answers?.[name];
  if (!answer)
    return failed(
      `The example has no answer for ${name}. Add answers: { ${name}: { ... } } to it`,
    );
  return answered({
    ...answer,
    ...Object.fromEntries(
      Object.entries(args).filter(([k]) => Object.hasOwn(answer, k)),
    ),
  });
}

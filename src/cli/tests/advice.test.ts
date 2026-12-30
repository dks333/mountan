import { expect, test } from "vitest";
import type { LoadedApp } from "../../apps/load.js";
import { adviseOn } from "../advice.js";

const app = (html: string) =>
  ({
    view: {
      html,
      blobs: false,
      parts: [
        { name: "monaco-editor", bytes: 5 * 1024 * 1024 },
        { name: "your code", bytes: 900 },
      ],
    },
    examples: { One: { data: { a: 1 } } },
  }) as unknown as LoadedApp;

test("a view over 4 MB gets a warning that names its largest parts", () => {
  expect(adviseOn(app("x".repeat(1000)))).toEqual([]);
  const [heavy] = adviseOn(app("x".repeat(5 * 1024 * 1024)));
  expect(heavy.level).toBe("warn");
  expect(heavy.text).toMatch(/5\.0 MB.*monaco-editor 5\.0 MB/);
});

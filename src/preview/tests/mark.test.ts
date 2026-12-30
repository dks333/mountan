import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { markPaths } from "../ui/lib/mark.js";

test("the icon of the docs draws the shared mark", () => {
  const svg = readFileSync(
    new URL("../../../docs/favicon.svg", import.meta.url),
    "utf8",
  );
  const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map(([, d]) => d);
  expect(paths).toEqual(markPaths);
});

import { expect, test } from "vitest";
import { moved, pasted, scalarFrom, tabbed } from "../ui/lib/cells.js";

test("the arrows stop at the edges, and Tab goes on to the next row", () => {
  const last = { row: 1, column: 2 };
  expect(moved(last, "ArrowDown", 2, 3)).toEqual(last);
  expect(moved(last, "Home", 2, 3)).toEqual({ row: 1, column: 0 });
  expect(moved(last, "a", 2, 3)).toBe(null);
  expect(tabbed({ row: 0, column: 2 }, false, 2, 3)).toEqual({
    row: 1,
    column: 0,
  });
  expect(tabbed(last, false, 2, 3)).toBe(null);
  expect(tabbed({ row: 0, column: 0 }, true, 2, 3)).toBe(null);
});

test("text turns into the kind of value that the column has", () => {
  expect(scalarFrom("1,240", 0)).toBe(1240);
  expect(scalarFrom("5x", 0)).toBe(undefined);
  expect(scalarFrom("", 0)).toBe(undefined);
  expect(scalarFrom("TRUE", false)).toBe(true);
  expect(scalarFrom("12", "")).toBe("12");
});

test("cells from a spreadsheet fill the table and add rows", () => {
  const rows = [
    { name: "Ada", calls: 1 },
    { name: "Lin", calls: 2 },
  ];
  const next = pasted(
    rows,
    [
      ["name", ""],
      ["calls", 0],
    ],
    { row: 1, column: 0 },
    "Grace\t1,000\nKim\tmany\textra\n",
  );
  expect(next).toEqual([
    { name: "Ada", calls: 1 },
    { name: "Grace", calls: 1000 },
    { name: "Kim", calls: 2 },
  ]);
});

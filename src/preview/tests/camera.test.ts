import { expect, test } from "vitest";
import { fitTo, nextStop, zoomAt } from "../ui/lib/camera.js";

test("zooming keeps the point under the pointer", () => {
  const from = { x: 40, y: -20, zoom: 0.8 };
  const at = { x: 300, y: 200 };
  const to = zoomAt(from, 1.7, at);
  expect((at.x - to.x) / to.zoom).toBeCloseTo((at.x - from.x) / from.zoom);
  expect((at.y - to.y) / to.zoom).toBeCloseTo((at.y - from.y) / from.zoom);
  expect(zoomAt(from, 99, at).zoom).toBe(4);
  expect(zoomAt(from, 0, at).zoom).toBe(0.1);
});

test("the buttons stop at round numbers", () => {
  expect(nextStop(0.83, 1)).toBe(1);
  expect(nextStop(1, -1)).toBe(0.75);
  expect(nextStop(4, 1)).toBe(4);
});

test("content is centered, never enlarged, and starts at the top when tall", () => {
  const room = { width: 1000, height: 800 };
  expect(fitTo({ width: 400, height: 200 }, room, 0)).toEqual({
    zoom: 1,
    x: 300,
    y: 300,
  });
  expect(fitTo({ width: 1904, height: 200 }, room, 0).zoom).toBe(0.5);
  expect(fitTo({ width: 400, height: 1408 }, room, 0).zoom).toBe(0.5);
  expect(fitTo({ width: 400, height: 1408 }, room, 0.75)).toEqual({
    zoom: 0.75,
    x: 350,
    y: 48,
  });
});

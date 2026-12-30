import { afterEach, expect, test, vi } from "vitest";
import { receive } from "../events.js";

const SITE = "https://mountan.dev";

afterEach(() => {
  vi.restoreAllMocks();
});

const post = async (body: string, headers: Record<string, string> = {}) => {
  const writeDataPoint = vi.fn();
  const { status } = await receive(
    new Request(`${SITE}/events`, {
      method: "POST",
      headers: {
        Origin: SITE,
        "Content-Length": String(body.length),
        "CF-IPCountry": "US",
        ...headers,
      },
      body,
    }),
    { writeDataPoint },
  );
  return { status, points: writeDataPoint.mock.calls.flat() };
};

test("a copied prompt is counted with where the visitor came from", async () => {
  expect(
    await post(JSON.stringify({ event: "copy_prompt", from: "x.com" })),
  ).toEqual({
    status: 204,
    points: [
      { indexes: ["copy_prompt"], blobs: ["copy_prompt", "x.com", "US"] },
    ],
  });
});

test("a visit is counted with the ref of the link", async () => {
  expect(await post(JSON.stringify({ event: "visit", from: "ref:x" }))).toEqual(
    {
      status: 204,
      points: [{ indexes: ["visit"], blobs: ["visit", "ref:x", "US"] }],
    },
  );
});

test("an error keeps its kind and place, and drops everything else", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  await post(
    JSON.stringify({
      event: "error",
      name: "TypeError",
      message: "secret",
      at: ["/assets/index-a1.js:1:20", "https://evil.test/secret.js:1:1"],
    }),
  );
  expect(log.mock.calls[0][0]).toHaveProperty(
    "stack",
    "Error: TypeError in a visitor's browser\n    at /assets/index-a1.js:1:20",
  );
});

test.each([
  ["another site", "{}", { Origin: "https://evil.test" }, 403],
  ["a large body", "{}", { "Content-Length": "5000" }, 413],
  ["no JSON", "nope", {}, 400],
  ["null", "null", {}, 400],
  ["an unknown event", '{"event":"other"}', {}, 400],
])("%s is refused", async (_, body, headers, status) => {
  expect(await post(body, headers)).toEqual({ status, points: [] });
});

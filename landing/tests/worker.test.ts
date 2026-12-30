import { afterEach, expect, test, vi } from "vitest";
import worker from "../worker.js";

const page = new Response("page");
const env = { ASSETS: { fetch: () => Promise.resolve(page) } };

afterEach(() => {
  vi.unstubAllGlobals();
});

const visit = async (path: string) => {
  const docs = vi.fn((request: Request) =>
    Promise.resolve(new Response(request.url)),
  );
  vi.stubGlobal("fetch", docs);
  const response = await worker.fetch(
    new Request(`https://mountan.dev${path}`, {
      headers: { Cookie: "a=1", Authorization: "Bearer x" },
    }),
    env,
  );
  return { response, asked: docs.mock.calls.map(([request]) => request) };
};

test.each([
  "/docs",
  "/docs/apps?from=home",
  "/_mintlify/api/search",
  "/mintlify-assets/a.js",
])("%s comes from the docs", async (path) => {
  const [asked] = (await visit(path)).asked;
  expect(asked.url).toBe(`https://mountan.mintlify.site${path}`);
  expect(asked.headers.get("X-Forwarded-Host")).toBe("mountan.dev");
  expect(asked.headers.has("Cookie")).toBe(false);
  expect(asked.headers.has("Authorization")).toBe(false);
  expect(asked.redirect).toBe("manual");
});

test.each(["/", "/docsify", "/assets/index.js"])(
  "%s comes from the website",
  async (path) => {
    const { response, asked } = await visit(path);
    expect(response).toBe(page);
    expect(asked).toEqual([]);
  },
);

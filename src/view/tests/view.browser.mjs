import assert from "node:assert/strict";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { folder, launch } from "../../../scripts/tests/helpers.mjs";
import { loadProject } from "../../apps/load.js";

const PROBE = `import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
export const app = defineApp({ title: "Probe", tool: "get_n" });
function Inner() {
  const { data, args, busy, theme, view } = useSession();
  return <>
    <p id="n">{String(data.n)} {String(args.of)} {theme}</p>
    <button disabled={busy} onClick={() => view.reload({ of: "b" })}>Reload</button>
    <button onClick={() => view.tellAgent("told")}>Tell</button>
    {view.canAsk && <button onClick={() => view.askAgent("asked")}>Ask</button>}
  </>;
}
export default () => <App loading={<p>Waiting</p>}><Title /><Inner /><Message /></App>;`;

let browser, examples, probe;

beforeAll(async () => {
  [browser, { apps: examples }, probe] = await Promise.all([
    launch(),
    loadProject(resolve("examples/mcp-apps")),
    loadProject(folder({ "probe.tsx": PROBE })).then(({ apps }) => apps[0]),
  ]);
});
afterAll(() => browser?.close());

async function open(html, { width = 720, args = {}, able = {} } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.route("http://chat.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100%;height:880px"></iframe>',
    }),
  );
  await page.goto("http://chat.test/");
  await page.evaluate(
    ({ html, args, able }) => {
      const frame = document.querySelector("iframe");
      window.asked = [];
      window.replies = [];
      window.send = (message) =>
        frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      window.answer = (params) =>
        window.send({ method: "ui/notifications/tool-result", params });
      addEventListener("message", ({ data }) => {
        if (data?.method === "ui/initialize")
          window.send({
            id: data.id,
            result: {
              protocolVersion: data.params.protocolVersion,
              hostInfo: { name: "test", version: "1" },
              hostCapabilities: { serverTools: {}, ...able },
              hostContext: { theme: "dark", locale: "en-US" },
            },
          });
        else if (data?.method === "ui/notifications/initialized") {
          window.send({
            method: "ui/notifications/tool-input",
            params: { arguments: args },
          });
          window.ready = true;
        } else if (data?.id !== undefined && data.method) {
          const params = { ...data.params };
          delete params._meta;
          window.asked.push({ method: data.method, ...params });
          window.send({ id: data.id, result: window.replies.shift() ?? {} });
        }
      });
      frame.srcdoc = html;
    },
    { html, args, able },
  );
  await page.waitForFunction(() => window.ready);
  return { page, view: page.frameLocator("iframe"), errors };
}

const height = (view) =>
  view.locator("#root").evaluate((root) => root.offsetHeight);

const settled = (page) => page.waitForTimeout(200);

test("every example waits as a skeleton of its own size, then shows its data", async () => {
  await Promise.all(
    examples.flatMap(({ name, view: { html }, examples }) =>
      [720, 360].map(async (width) => {
        const { args, data } = Object.values(examples)[0];
        const { page, view, errors } = await open(html, { width, args });
        const waiting = view.locator("[data-skeleton]");
        await waiting.waitFor({ state: "attached" });
        await settled(page);
        assert.ok(await view.locator("[data-skeleton-bars] > i").count(), name);
        const before = await height(view);
        await page.evaluate((data) => {
          window.answer({ content: [], structuredContent: data });
        }, data);
        await waiting.waitFor({ state: "detached" });
        await settled(page);
        const after = await height(view);
        assert.ok(
          Math.abs(after - before) <= 48,
          `${name} at ${width}: ${before} then ${after}`,
        );
        assert.equal(await view.locator("[data-skeleton-bars]").count(), 0);
        assert.deepEqual(errors, [], name);
        await page.close();
      }),
    ),
  );
});

test("a view shows the result, loads it again with other arguments, and keeps it when that fails", async () => {
  const { page, view, errors } = await open(probe.view.html, {
    args: { of: "a", also: 1 },
  });
  await view.getByText("Waiting").waitFor();
  await page.evaluate(() =>
    window.answer({ content: [], structuredContent: { n: 1 } }),
  );
  await view.getByText("1 a dark").waitFor();
  await view.getByRole("heading", { name: "Probe" }).waitFor();
  const reload = view.getByRole("button", { name: "Reload" });

  await page.evaluate(() =>
    window.replies.push(
      { content: [], structuredContent: { n: 2 } },
      { isError: true, content: [{ type: "text", text: "Too many" }] },
    ),
  );
  await reload.click();
  await view.getByText("2 b dark").waitFor();
  assert.deepEqual(await page.evaluate(() => window.asked), [
    { method: "tools/call", name: "get_n", arguments: { of: "b", also: 1 } },
  ]);
  await reload.click();
  await view.getByRole("alert").getByText("Too many").waitFor();
  await view.getByText("2 b dark").waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test("a tool that fails shows its message instead of the app", async () => {
  const { page, view } = await open(probe.view.html);
  await page.evaluate(() =>
    window.answer({
      isError: true,
      content: [{ type: "text", text: "No access" }],
    }),
  );
  await view.getByRole("alert").getByText("No access").waitFor();
  assert.equal(await view.locator("#n").count(), 0);
  await page.close();
});

test("the agent is only told and asked where the AI tool allows it", async () => {
  const answer = (page) =>
    page.evaluate(() =>
      window.answer({ content: [], structuredContent: { n: 1 } }),
    );

  const plain = await open(probe.view.html);
  await answer(plain.page);
  await plain.view.getByRole("button", { name: "Tell" }).click();
  assert.equal(
    await plain.view.getByRole("button", { name: "Ask" }).count(),
    0,
  );
  assert.deepEqual(await plain.page.evaluate(() => window.asked), []);
  await plain.page.close();

  const able = await open(probe.view.html, {
    able: { message: { text: {} }, updateModelContext: { text: {} } },
  });
  await answer(able.page);
  await able.view.getByRole("button", { name: "Tell" }).click();
  await able.view.getByRole("button", { name: "Ask" }).click();
  await able.page.waitForFunction(() => window.asked.length === 2);
  assert.deepEqual(
    (await able.page.evaluate(() => window.asked)).map(
      ({ method, content }) => [method, content[0].text],
    ),
    [
      ["ui/update-model-context", "told"],
      ["ui/message", "asked"],
    ],
  );
  await able.page.close();
});

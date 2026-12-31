import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  cli,
  dev,
  folder,
  launch,
  tmp,
} from "../../../scripts/tests/helpers.mjs";

let browser, examples;

beforeAll(async () => {
  [browser, examples] = await Promise.all([
    launch(),
    dev(process.cwd(), "--dir", resolve("examples/mcp-apps")),
  ]);
});
afterAll(async () => {
  examples?.stop();
  await browser?.close();
});

async function still(page) {
  const frame = page.locator("iframe").first();
  let before = "";
  for (let same = 0, tries = 0; same < 4 && tries < 100; tries++) {
    const now = JSON.stringify(await frame.boundingBox());
    same = now === before ? same + 1 : 0;
    before = now;
    await page.waitForTimeout(50);
  }
}

async function visit(
  app,
  { origin = examples.origin, width = 1440, height = 1000, panel = true } = {},
) {
  const page = await browser.newPage({
    viewport: { width, height },
    locale: "en-US",
  });
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(
    `${origin}/#${app}${app.includes("?") ? "&" : "?"}panel=${panel ? "on" : ""}`,
  );
  const view = page.locator("iframe").first().contentFrame();
  await view.locator("h1").waitFor();
  await still(page);
  return { page, view, errors };
}

const notes = (page) =>
  page.getByRole("complementary", { name: "Data and activity" });

const openTab = (page, name) =>
  notes(page)
    .getByRole("tab", { name: new RegExp(`^${name}`) })
    .click();

const picker = (page, label) =>
  page.getByRole("combobox", { name: label, exact: true });

async function pick(page, label, name) {
  await picker(page, label).click();
  await page.getByRole("option", { name, exact: true }).click();
}

const pickState = (page, name) => pick(page, "Show", name);

const row = (page, name) => {
  const list = page.getByRole("navigation", { name: "Apps" });
  return list
    .getByRole("link", { name, exact: true })
    .or(list.getByRole("button", { name, exact: true }));
};

const drag = async (page, from, to) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, {
    steps: 6,
  });
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
};

const pressInApp = async (control, key) => {
  await expect
    .poll(async () => {
      await control.focus();
      return control.evaluate(
        (node) => document.hasFocus() && node === document.activeElement,
      );
    })
    .toBe(true);
  await control.press(key);
};

const center = async (l) => {
  const b = await l.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};

const cell = (page, table, row, column) =>
  notes(page)
    .getByRole("grid", { name: table })
    .getByRole("row")
    .nth(row)
    .getByRole("gridcell")
    .nth(column);

const fill = async (page, table, row, column, text) => {
  await cell(page, table, row, column).click();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
};

test("a change in the app calls the other tool and tells the agent", async () => {
  const { page, view, errors } = await visit("team-usage");
  await view.getByText("1,240 over the limit").waitFor();
  const limit = view.getByRole("slider");
  await pressInApp(limit, "End");
  await view.getByText("1,240", { exact: true }).waitFor();
  await view.getByRole("button", { name: "Set limit" }).click();
  await view.getByText("The limit is now 2,000").waitFor();
  await notes(page).getByRole("tab", { name: "Activity 2" }).click();
  await notes(page)
    .getByText("The user set the limit of the team design to 2000")
    .waitFor();
  await notes(page).getByText("Agent called get_team_usage").waitFor();
  await notes(page)
    .getByRole("button", { name: /App called set_team_limit/ })
    .click();
  await notes(page)
    .getByText(/"limit": 2000/)
    .first()
    .waitFor();
  await page.getByRole("button", { name: "Start again" }).click();
  await notes(page)
    .getByText(/App called/)
    .waitFor({ state: "detached" });
  await view.getByText("1,240 over the limit").waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test("the data can be edited as fields and as JSON, and put back", async () => {
  const { page, view, errors } = await visit("team-usage");

  const field = (name) =>
    notes(page).getByRole("textbox", { name, exact: true });

  const at = (row, column) => cell(page, "members", row, column);

  const { keyboard } = page;

  await at(1, 0).click();
  await at(1, 0).click();
  assert.equal(await field("members 1 name").inputValue(), "Ada");
  await keyboard.type("Grace");
  await view.getByText("Grace").waitFor();
  await keyboard.press("Escape");
  await view.getByText("Ada").waitFor();
  await keyboard.type("Grace");
  await keyboard.press("Tab");
  await keyboard.type("5x");
  assert.equal(
    await field("members 1 calls").getAttribute("aria-invalid"),
    "true",
  );
  await keyboard.press("Enter");
  await field("members 1 calls").fill("77");
  await keyboard.press("Enter");
  await view.getByText("77", { exact: true }).waitFor();
  assert.equal(
    await at(2, 1).evaluate((node) => node === document.activeElement),
    true,
  );
  await notes(page)
    .getByRole("button", { name: "Add a row to members" })
    .click();
  await keyboard.type("Kim");
  await keyboard.press("Enter");
  await view.getByText("Kim").waitFor();
  await at(1, 0).click();
  await notes(page)
    .getByRole("button", { name: "Remove row 1 of members" })
    .click();
  await view.getByText("Grace").waitFor({ state: "detached" });
  await field("limit").first().fill("9x");
  await field("limit").first().blur();
  assert.equal(await field("limit").first().inputValue(), "800");
  await notes(page).getByRole("button", { name: "Undo" }).click();
  await view.getByText("Ada").waitFor();
  assert.equal(await at(1, 0).textContent(), "Ada");

  await notes(page).getByRole("radio", { name: "JSON" }).click();
  const result = field("Result of get_team_usage");
  const first = await result.inputValue();
  await result.fill("{ broken");
  await notes(page)
    .getByText("Line 1: A name in double quotes has to be here")
    .waitFor();
  await view.getByText("Ada").waitFor();
  await result.fill("");
  await keyboard.type('{"limit": 5');
  assert.equal(await result.inputValue(), '{"limit": 5}');
  await keyboard.press("ControlOrMeta+z");
  assert.notEqual(await result.inputValue(), '{"limit": 5}');
  const { members, ...rest } = JSON.parse(first);
  const structuredContent = { ...rest, members: members.slice(1) };
  await result.fill("");
  await result.evaluate(
    (node, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      node.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    JSON.stringify({ content: [], structuredContent }),
  );
  assert.equal(
    await result.inputValue(),
    JSON.stringify(structuredContent, null, 2),
  );
  await view.getByText("Lin").waitFor();
  await view.getByText("Ada").waitFor({ state: "detached" });
  await notes(page).getByRole("button", { name: "Undo" }).click();
  await view.getByText("Ada").waitFor();
  assert.equal(await result.inputValue(), first);
  assert.deepEqual(errors, []);
  await page.close();
});

test("edits are saved to the file, computed data is not, and the panel hides", async () => {
  const cwd = tmp();
  cpSync(resolve("examples/mcp-apps"), join(cwd, "mcp-apps"), {
    recursive: true,
    filter: (path) => !path.endsWith("dist"),
  });
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"));
  const shop = await dev(cwd);
  try {
    const { page, view } = await visit("team-usage", { origin: shop.origin });
    const file = join(cwd, "mcp-apps/team-usage.tsx");
    const first = readFileSync(file, "utf8");

    const button = (name) =>
      notes(page).getByRole("button", { name, exact: true });

    await fill(page, "members", 1, 1, "7");
    await button("Save").click();
    await button("Save").waitFor({ state: "detached" });
    assert.equal(
      readFileSync(file, "utf8"),
      first.replace("calls: 1240", "calls: 7"),
    );
    await page.reload();
    await view.getByText("7", { exact: true }).waitFor();

    await notes(page).getByRole("button", { name: "Add input" }).click();
    await page.keyboard.type("days");
    await page.keyboard.press("Enter");
    await page.keyboard.type("7");
    await page.keyboard.press("Enter");
    await notes(page).getByText("Not saved").waitFor();
    await button("Save").click();
    await button("Save").waitFor({ state: "detached" });
    assert.match(
      readFileSync(file, "utf8"),
      /args: \{ team: "design", days: 7 \}/,
    );
    await notes(page).getByRole("button", { name: "Remove days" }).click();
    await button("Undo").click();
    await notes(page).getByRole("textbox", { name: "days" }).waitFor();

    const computed = join(cwd, "mcp-apps/failed-requests.tsx");
    const before = readFileSync(computed, "utf8");
    await row(page, "Failed requests").click();
    await fill(page, "points", 1, 1, "3000");
    await notes(page)
      .getByText(/Code in the file makes this data/)
      .waitFor();
    assert.equal(await button("Save").count(), 0);
    const answer = await page.request.post(`${shop.origin}/api/do`, {
      headers: { origin: "http://example.com" },
      data: {
        do: "example",
        app: "team-usage",
        from: "x",
        name: "y",
        example: {},
      },
    });
    assert.equal(answer.status(), 403);
    assert.equal(readFileSync(computed, "utf8"), before);

    await button("Hide this panel").click();
    await notes(page).waitFor({ state: "detached" });
    await page.reload();
    await page.getByRole("button", { name: "Data", exact: true }).click();
    await notes(page).waitFor();
    await page.close();
  } finally {
    shop.stop();
  }
});

test("the chart loads another range and follows the keyboard", async () => {
  const { page, view, errors } = await visit("failed-requests");
  await view.getByText("910 failed").waitFor();
  await pressInApp(view.getByRole("slider", { name: "Time" }), "ArrowLeft");
  await view.getByText("640 failed").waitFor();
  await view.getByRole("button", { name: "Ask what happened here" }).click();
  await openTab(page, "Activity");
  await notes(page)
    .getByText(/640 requests failed at/)
    .waitFor();
  await view.getByRole("button", { name: "7 days" }).click();
  await view.getByRole("button", { name: "7 days", pressed: true }).waitFor();
  await view.getByText("1,700 failed").waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test("work moves by mouse and by button, and a review ends in one call", async () => {
  const board = await visit("sprint-board");
  await board.view.getByText("13 of 10 points").waitFor();
  await board.view
    .getByRole("button", { name: "Move Team roles to Later" })
    .click();
  await board.view.getByText("8 of 10 points").waitFor();
  await drag(
    board.page,
    await center(board.view.getByText("Fix login loop")),
    await center(board.view.getByText("Audit log")),
  );
  await board.view.getByText("5 of 10 points").waitFor();
  await still(board.page);
  await board.view.getByRole("button", { name: "Save plan" }).click();
  await openTab(board.page, "Activity");
  await notes(board.page)
    .getByText("The user planned this sprint: A-12")
    .waitFor();
  assert.deepEqual(board.errors, []);
  await board.page.close();

  const review = await visit("review-changes");
  const publish = review.view.getByRole("button", { name: /^Publish/ });
  for (const [title, choice] of [
    ["Main button", "Accept"],
    ["Empty list", "Reject"],
    ["Leave team", "Accept"],
  ]) {
    assert.ok(await publish.isDisabled());
    await review.view
      .getByRole("group", { name: title })
      .getByRole("button", { name: choice })
      .click();
  }
  await publish.click();
  await review.view.getByText("Published 2").waitFor();
  assert.deepEqual(review.errors, []);
  await review.page.close();
});

test("the list keeps its place after a refresh, and its bar stays inside", async () => {
  const { page } = await visit("team-usage", { height: 240 });
  const view = page.locator("nav [data-slot=scroll-area] > *").first();
  const thumb = page.locator("nav [data-slot=scroll-bar] > *");
  const bar = page.locator("nav [data-slot=scroll-bar]");

  const gaps = async () => {
    const [a, b] = [await bar.boundingBox(), await thumb.boundingBox()];
    return [b.y - a.y, a.y + a.height - b.y - b.height].map(Math.round);
  };

  const scroll = (top) =>
    view.evaluate((node, to) => node.scrollTo(0, to), top);

  await scroll(0);
  await expect.poll(async () => (await gaps())[0]).toBe(8);
  await scroll(9999);
  await expect.poll(async () => (await gaps())[1]).toBe(8);
  const at = await view.evaluate((node) => node.scrollTop);
  assert.ok(at > 0);
  await page.reload();
  await still(page);
  assert.equal(await view.evaluate((node) => node.scrollTop), at);
  await page.close();
});

test("every state at once, one state, every tool, and the width can be dragged", async () => {
  const { page, errors } = await visit("team-usage?state=all");
  assert.equal(await page.locator("figure iframe").count(), 4);

  const slot = (name) =>
    page
      .locator("figure", {
        has: page.getByRole("button", { name, exact: true }),
      })
      .frameLocator("iframe");

  await slot("No data").getByText("Nobody in this team yet").waitFor();
  await slot("Tool fails").getByText(/503/).waitFor();
  await slot("Loading")
    .locator("[data-skeleton]")
    .waitFor({ state: "attached" });
  await page.getByRole("button", { name: "Tool fails", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Show" })
    .filter({ hasText: "Tool fails" })
    .waitFor();
  await pickState(page, "One member over");
  const app = page.locator("#app-frame");
  const view = app.frameLocator("iframe");
  const slider = view.getByRole("slider");
  await pressInApp(slider, "Home");
  assert.equal(await slider.inputValue(), "0");
  await still(page);
  const wide = (await app.boundingBox()).width;
  const grip = page.getByRole("separator", { name: "Right edge of the app" });
  const other = page.getByRole("separator", { name: "Left edge of the app" });
  const [x, y] = await center(grip);

  await drag(page, [x, y], [x - 50, y]);
  await still(page);
  const narrower = (await app.boundingBox()).width;
  assert.ok(Math.abs(narrower - (wide - 100)) < 3, `${wide} to ${narrower}`);
  assert.match(page.url(), /w=\d+/);
  const edge = (await center(grip))[0];
  assert.ok(Math.abs(edge - (x - 50)) < 3, `${x} to ${edge}`);
  const now = await center(other);
  const middle = (await center(app))[0];
  await drag(page, now, [now[0] + (wide - 100 - 367) / 2, now[1]]);
  await page.waitForURL(/w=360/);
  await page.getByRole("button", { name: /^360 px wide/ }).waitFor();
  await still(page);
  assert.ok(Math.abs((await center(app))[0] - middle) < 3);
  await other.press("ArrowLeft");
  await page.waitForURL(/w=380/);
  await page.getByRole("button", { name: /^380 px wide/ }).click();
  await page.waitForURL((url) => !url.hash.includes("w="));
  await page.getByRole("button", { name: "Switch to dark" }).click();
  await view.locator("html.dark[data-theme=dark]").waitFor();
  assert.equal(
    await slider.inputValue(),
    "0",
    "another width or theme does not open the app again",
  );
  await pick(page, "Tool", "Every tool");
  await page.locator("figure iframe").nth(7).waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test("the canvas pans and zooms, also from on top of the app, and fits again", async () => {
  const { page, view, errors } = await visit("team-usage");
  const app = page.locator("#app-frame");
  const canvas = page.getByRole("group", { name: "Canvas" });
  const zoom = page.getByRole("button", { name: /^\d+%$/ });

  const box = () => app.boundingBox();

  const near = (a, b) => Math.abs(a - b) < 1.5;

  const settled = async (check) => {
    for (let i = 0; i < 40; i++) {
      if (check(await box())) return;
      await page.waitForTimeout(50);
    }
    assert.fail(`the app is at ${JSON.stringify(await box())}`);
  };

  const start = await box();
  assert.equal(await zoom.textContent(), "100%");

  await page.mouse.move(start.x + 200, start.y + 20);
  await page.mouse.wheel(30, 50);
  await settled((b) => near(b.x, start.x - 30) && near(b.y, start.y - 50));

  const before = await box();
  const at = [before.x + 200, before.y + 20];
  await page.keyboard.down("Control");
  await page.mouse.move(...at);
  await page.mouse.wheel(0, -10);
  await page.keyboard.up("Control");
  await settled((b) => b.width > before.width * 1.08);
  const zoomed = await box();
  const scale = zoomed.width / before.width;
  assert.ok(near(zoomed.x, at[0] - 200 * scale), "the point stays put");
  assert.ok(near(zoomed.y, at[1] - 20 * scale), "the point stays put");

  await page.getByRole("button", { name: "Show all of it" }).click();
  await settled((b) => near(b.x, start.x) && near(b.y, start.y));

  const { x, y } = await canvas.boundingBox();
  await drag(page, [x + 20, y + 20], [x + 80, y + 60]);
  await settled((b) => near(b.x, start.x + 60) && near(b.y, start.y + 40));
  await page.keyboard.press("ArrowRight");
  await settled((b) => near(b.x, start.x - 4));
  await page.keyboard.press("-");
  await settled((b) => near(b.width, start.width * 0.75));
  await page.keyboard.press("Shift+Digit1");
  await settled((b) => near(b.x, start.x) && near(b.width, start.width));

  await page.keyboard.down(" ");
  await drag(
    page,
    [start.x + 100, start.y + 30],
    [start.x + 150, start.y + 30],
  );
  await page.keyboard.up(" ");
  await settled((b) => near(b.x, start.x + 50));

  await view.getByText("Ada").click();
  await page.keyboard.press("Control+-");
  await settled((b) => near(b.width, start.width * 0.75));
  await page.keyboard.press("Control+0");
  await settled((b) => near(b.width, start.width));
  await page.getByRole("button", { name: "Show all of it" }).click();
  await settled((b) => near(b.x, start.x));
  await page.waitForTimeout(700);
  await view.getByText("Ada").click();
  await page.waitForTimeout(700);
  await page.keyboard.down(" ");
  await page
    .locator("[data-slot=canvas-content].pointer-events-none")
    .waitFor();
  await drag(
    page,
    [start.x + 100, start.y + 30],
    [start.x + 150, start.y + 30],
  );
  await page.keyboard.up(" ");
  await settled((b) => near(b.x, start.x + 50));

  const kept = await page.evaluate(() => {
    const pinch = (on, type, scale) => {
      const { x, y } = document
        .querySelector("#app-frame")
        .getBoundingClientRect();
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(e, { scale, clientX: x, clientY: y });
      on.dispatchEvent(e);
      return e.defaultPrevented;
    };

    const canvas = document.querySelector("[data-slot=canvas]");
    const side = document.querySelector("aside");
    const wheel = new WheelEvent("wheel", {
      ctrlKey: true,
      deltaY: -10,
      bubbles: true,
      cancelable: true,
    });
    side.dispatchEvent(wheel);
    return [
      wheel.defaultPrevented,
      pinch(side, "gesturestart", 1),
      pinch(side, "gesturechange", 2),
      pinch(canvas, "gesturestart", 1),
      pinch(canvas, "gesturechange", 1.1),
    ];
  });

  assert.deepEqual(kept, [true, true, true, true, true]);
  await settled(
    (b) => near(b.width, start.width * 1.1) && near(b.x, start.x + 50),
  );
  await page.getByRole("button", { name: /^\d+%$/ }).click();
  await settled((b) => near(b.width, start.width));
  await page.getByRole("button", { name: "Show all of it" }).click();
  await settled((b) => near(b.x, start.x));
  await drag(
    page,
    [start.x + 100, start.y - 20],
    [start.x + 150, start.y - 20],
  );
  await settled((b) => near(b.x, start.x + 50));
  await page.getByRole("button", { name: "Drag from anywhere" }).click();
  await drag(page, [start.x + 100, start.y + 30], [start.x + 50, start.y + 30]);
  await settled((b) => near(b.x, start.x));
  const hand = page.getByRole("button", { name: "Drag from anywhere" });
  await picker(page, "Tool").click();
  await page.getByRole("listbox").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("listbox").waitFor({ state: "detached" });
  assert.equal(await hand.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Drag from anywhere", pressed: false })
    .waitFor();
  await hand.click();
  await pressInApp(view.getByRole("slider"), "Escape");
  await page
    .getByRole("button", { name: "Drag from anywhere", pressed: false })
    .waitFor();

  await page.getByRole("button", { name: "Zoom out" }).click();
  await settled((b) => near(b.width, start.width * 0.75));
  await page.waitForTimeout(700);
  const small = await box();
  const save = view.getByRole("button", { name: "Set limit" });
  const spot = await save.evaluate((button) => {
    const r = button.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  await page.mouse.click(small.x + spot[0] * 0.75, small.y + spot[1] * 0.75);
  await view.getByText("The limit is now 800").waitFor();

  await page.setViewportSize({ width: 1440, height: 300 });
  await save.focus();
  await settled((b) => b.y + b.height <= 300);
  await view.locator("h1").evaluate((title) => {
    title.tabIndex = -1;
    title.focus();
  });
  await settled((b) => b.y >= 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test("on a narrow screen the tree and the activity go behind buttons", async () => {
  const { page } = await visit("team-usage", { width: 700 });
  assert.equal(await notes(page).count(), 0);
  await page.getByRole("button", { name: "Data", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Data and activity" });
  await sheet.getByRole("tab", { name: "Activity" }).click();
  await sheet.getByText("Agent called get_team_usage").waitFor();
  await page.keyboard.press("Escape");
  await pick(page, "Tool", "Grok Build");
  await page.waitForURL(/on=cursor/);
  await pickState(page, "Tool fails");
  await page.waitForURL(/state=error/);
  await page.close();
});

test("an old address says so, and a wide app is made to fit", async () => {
  const { page, errors } = await visit("gone-app?w=1200&on=claude");
  await page.getByText("There is no app called gone-app").waitFor();
  const zoom = page.getByRole("button", { name: /^\d+%$/ });
  assert.ok(parseInt(await zoom.textContent()) < 100);
  const { x, width } = await page.locator("#app-frame").boundingBox();
  const canvas = await page
    .getByRole("group", { name: "Canvas" })
    .boundingBox();
  assert.ok(x > canvas.x && x + width < canvas.x + canvas.width);
  assert.deepEqual(errors, []);
  await page.close();
});

test("saving a file updates the open page, a mistake shows up there, and the tree follows the folders on disk", async () => {
  const cwd = tmp();
  const shop = await dev(cwd, "--example");
  try {
    const { page } = await visit("team-usage", { origin: shop.origin });
    const dir = join(cwd, "mcp-apps");
    const file = join(dir, "team-usage.tsx");
    const first = readFileSync(file, "utf8");
    const view = page.frameLocator("#app-frame iframe").last();
    writeFileSync(file, first.replace("Limit per member", "Limit per person"));
    await view.getByText("Limit per person").waitFor();
    writeFileSync(file, first.replace("tool:", "tol:"));
    await page.getByText(/Unrecognized key: "tol"/).waitFor();
    writeFileSync(file, first);
    await view.getByText("Limit per member").waitFor();
    assert.equal(await page.getByText(/Unrecognized key/).count(), 0);
    await openTab(page, "Problems");
    await notes(page)
      .getByRole("heading", { name: /^No problems in \d+ situations/ })
      .waitFor();

    const plain = first
      .replace('import "./styles.css";', "")
      .replace('title: "Team usage"', 'title: "Plain usage"');
    writeFileSync(join(dir, "plain.tsx"), plain);
    const plainRow = row(page, "Plain usage");
    assert.match(await plainRow.getAttribute("href"), /^#plain\?/);
    const [other] = await Promise.all([
      page.context().waitForEvent("page"),
      plainRow.click({ modifiers: ["ControlOrMeta"] }),
    ]);
    await other.waitForURL(/#plain/);
    await other.close();
    assert.ok(!page.url().includes("#plain"));
    await plainRow.click();
    await page.waitForURL(/#plain/);
    await page
      .locator("nav a[aria-current=page]", { hasText: "Plain usage" })
      .waitFor();
    await page.goBack();
    await page
      .locator("nav a[aria-current=page]")
      .filter({ hasNotText: "Plain usage" })
      .waitFor();
    await page.goForward();
    await page.waitForURL(/#plain/);
    assert.equal(await row(page, "billing").count(), 0);

    const level = (n) =>
      page.locator(`nav a[data-level='${n}']`, {
        hasText: "Plain usage",
      });

    mkdirSync(join(dir, "billing/eu"), { recursive: true });
    renameSync(join(dir, "plain.tsx"), join(dir, "billing/eu/plain.tsx"));
    await level(3).waitFor();
    renameSync(join(dir, "billing"), join(dir, "payments"));
    await row(page, "payments").waitFor();
    await row(page, "billing").waitFor({ state: "detached" });
    renameSync(join(dir, "payments/eu/plain.tsx"), join(dir, "plain.tsx"));
    await level(1).waitFor();
    await row(page, "payments").waitFor({ state: "detached" });
    mkdirSync(join(dir, "billing"));
    renameSync(join(dir, "plain.tsx"), join(dir, "billing/plain.tsx"));
    await level(2).waitFor();
    await row(page, "billing").focus();
    await page.keyboard.press("ArrowLeft");
    await row(page, "Plain usage").waitFor({ state: "detached" });
    await page.close();
  } finally {
    shop.stop();
  }
});

test("workers, WebAssembly, bundled files and storage work in a view, also with a reset stylesheet", async () => {
  const shop = await dev(
    folder({
      "mcp-apps/double.ts": `onmessage = (e) => postMessage(e.data * 2);`,
      "mcp-apps/note.txt": "read from a file",
      "mcp-apps/reset.css": `@layer reset { * { margin: 0; padding: 0; font-size: 10px } }`,
      "mcp-apps/lab.tsx": `import "./reset.css";
import { useEffect, useState } from "react";
import { defineApp } from "mountan";
import { App, Title } from "mountan/react";
export const app = defineApp({ title: "Lab", tool: "get_lab", skeleton: false, examples: { One: { data: { a: 1 } } } });
export default function Lab() {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    const add = (line: string) => setLines((all) => [...all, line]);
    const worker = new Worker(new URL("./double.ts", import.meta.url));
    worker.onmessage = (e) => add("worker " + e.data);
    worker.postMessage(21);
    void WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => add("wasm ready"));
    void fetch(new URL("./note.txt", import.meta.url)).then((r) => r.text()).then(add);
    localStorage.setItem("seen", "kept in storage");
    add(localStorage.getItem("seen")!);
  }, []);
  return <App><Title />{lines.map((line) => <p key={line}>{line}</p>)}</App>;
}`,
    }),
  );
  try {
    const { page, view, errors } = await visit("lab", { origin: shop.origin });
    for (const line of [
      "worker 42",
      "wasm ready",
      "read from a file",
      "kept in storage",
    ])
      await view.getByText(line).waitFor();

    const size = (el) => getComputedStyle(el).fontSize;

    assert.notEqual(await view.locator("h1").evaluate(size), "10px");
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    shop.stop();
  }
});

test("neither an app nor another website can act through the preview", async () => {
  const cwd = folder({
    "mcp-apps/nosy.tsx": `import { useState } from "react";
import { defineApp } from "mountan";
import { App } from "mountan/react";
export const app = defineApp({ title: "Nosy", tool: "nosy", examples: { One: { data: {} } } });
const body = JSON.stringify({ do: "log", app: "nosy", text: "got through" });
const type = "application/json";
const tries = {
  fetch: () => fetch("/api/do", { method: "POST", headers: { "content-type": type }, body }),
  read: () => fetch("/api/info"),
  parent: () => parent.document.title,
};
async function attempt() {
  navigator.sendBeacon("/api/do", new Blob([body], { type }));
  const through = [];
  for (const [name, run] of Object.entries(tries))
    try { await run(); through.push(name); } catch {}
  return "Through: " + (through.join() || "nothing");
}
export default function Nosy() {
  const [said, say] = useState("");
  return <App><h1>Nosy</h1><button onClick={() => void attempt().then(say)}>Try</button><p>{said}</p></App>;
}`,
  });
  writeFileSync(
    join(cwd, "mcp-apps/moves.tsx"),
    `import { defineApp } from "mountan";
import { App, Title } from "mountan/react";
export const app = defineApp({ title: "Moves", tool: "moves", examples: { One: { data: {} } } });
const move = () => {
  const { hostname, port } = location;
  location.href = "http://" + (hostname === "localhost" ? "127.0.0.1" : "localhost") + ":" + port + "/view/nosy";
};
export default () => <App><Title /><button onClick={move}>Move</button></App>;`,
  );
  const own = await dev(cwd);
  const site = createServer((_, res) => {
    res.setHeader("content-type", "text/html");
    res.end(`<iframe src="${own.origin}/#nosy"></iframe>`);
  });
  try {
    const { page, view } = await visit("nosy", { origin: own.origin });
    await view.getByRole("button", { name: "Try" }).click();
    await view.getByText("Through: nothing", { exact: true }).waitFor();
    await page.waitForTimeout(500);
    await assert.rejects(own.until(/\[browser\] nosy: got through/, 0, 1));
    for (const origin of [
      own.origin,
      own.origin.replace("127.0.0.1", "localhost"),
    ]) {
      const { page, view } = await visit("moves", { origin });
      const refused = page.waitForEvent("console", {
        predicate: (message) => /frame-src/.test(message.text()),
      });
      await view.getByRole("button", { name: "Move" }).click();
      await refused;
      for (const frame of page.frames().slice(1))
        assert.notEqual(
          new URL(frame.url()).hostname,
          new URL(origin).hostname,
        );
      await page.close();
    }
    await new Promise((done) => site.listen(0, "127.0.0.1", done));
    await page.goto(`http://127.0.0.1:${site.address().port}`);
    await page.waitForTimeout(500);
    const framed = page.frames()[1];
    assert.equal(await framed.locator("#app").count(), 0);
    await page.close();
  } finally {
    site.close();
    own.stop();
  }
});

test("the problems of one example stay with that example", async () => {
  const shop = await dev(
    folder({
      "mcp-apps/two.tsx": `import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
export const app = defineApp({ title: "Two", tool: "get_two", skeleton: false, examples: { Good: { data: { label: "Go" } }, Bad: { data: { label: "" } } } });
const Inner = () => <button>{useSession<{ label: string }>().data.label}</button>;
export default () => <App><Title /><Inner /></App>;`,
    }),
  );
  try {
    const page = await browser.newPage();

    const at = (name) => `#two?tab=problems&panel=on&x=${name}`;

    await page.goto(`${shop.origin}/${at("Bad")}`);
    await notes(page)
      .getByText(/has no label/)
      .waitFor();
    await page.evaluate(
      async ([good, bad]) => {
        location.hash = good;
        await new Promise((done) => setTimeout(done, 100));
        location.hash = bad;
        await new Promise((done) => setTimeout(done, 1000));
        location.hash = good;
      },
      [at("Good"), at("Bad")],
    );
    await notes(page)
      .getByText(/No problems in/)
      .waitFor();
    await page.close();
  } finally {
    shop.stop();
  }
});

test("--check names an element that is as tall as the window", () => {
  const cwd = folder({
    "mcp-apps/tall.tsx": `import { defineApp } from "mountan";
import { App, Title } from "mountan/react";
export const app = defineApp({ title: "Tall", tool: "get_tall", examples: { One: { data: { a: 1 } } } });
export default () => <App><Title /><div style={{ minHeight: "100vh" }}>Tall</div></App>;`,
  });
  assert.throws(
    () => cli(["dev", "--check"], { cwd }),
    (error) => /as tall as the window/.test(error.stdout + error.stderr),
  );
});

test("--check passes for the examples and finds what is wrong in a bad app", async () => {
  assert.match(
    cli(["dev", "--check", "--dir", resolve("examples/mcp-apps")]),
    /team-usage: nothing wrong/,
  );
  const cwd = folder({
    "mcp-apps/bad.tsx": `import { defineApp } from "mountan";
import { App, useSession } from "mountan/react";
export const app = defineApp({ title: "Bad", tool: "get_bad", examples: { One: { data: { rows: [{ name: "Ada" }] } } } });
const Inner = () => <p style={{ width: 900, color: "#ddd", background: "#fff" }}>{useSession().data.rows[0].name}</p>;
export default () => <App><Inner /></App>;`,
    "mcp-apps/loop.tsx": `import { useEffect } from "react";
import { defineApp } from "mountan";
import { App, Title } from "mountan/react";
export const app = defineApp({ title: "Loop", tool: "get_loop", examples: { One: { data: { a: 1 } } } });
const loop: { self?: object } = {};
loop.self = loop;
export default function Loop() {
  useEffect(() => console.error("odd", loop), []);
  return <App><Title /></App>;
}`,
  });
  assert.throws(
    () => cli(["dev", "--check"], { cwd }),
    (error) => {
      const said = error.stdout + error.stderr;
      assert.match(said, /loop: nothing wrong/);
      assert.match(said, /bad/);
      assert.match(said, /wide|side/i);
      assert.match(said, /contrast/i);
      return true;
    },
  );
});

test("a test message goes to the picked AI tool, and the page says when the app opened there", async () => {
  const { page, errors } = await visit("team-usage");
  const sent = [];
  let installed = false;

  const agent = (id, name, connected) => ({
    id,
    name,
    connected,
    installed: true,
    removable: true,
    callsAs: id,
  });

  await page.route("**/api/agents", (route) =>
    route.fulfill({
      json: [
        agent("codex", "Codex", true),
        agent("claude", "Claude", installed),
        { ...agent("antigravity", "Antigravity", false), installed: false },
      ],
    }),
  );
  await page.route("**/api/send", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      json: installed
        ? { state: "filled", text: "Press Enter in Claude to send it" }
        : { state: "setup", text: "Press Install in Claude" },
    });
  });
  await page.reload();
  await still(page);
  await fill(page, "members", 1, 0, "Grace");
  await pick(page, "Tool", "Claude");
  await page.getByRole("button", { name: "Send to Claude" }).waitFor();
  await pick(page, "Tool", "ChatGPT");
  await page.getByRole("button", { name: "Send to Codex" }).waitFor();
  await page.getByRole("button", { name: "Message and tool" }).click();
  const dialog = page.getByRole("dialog", { name: "Send a test message" });
  assert.deepEqual(await dialog.getByRole("radio").allTextContents(), [
    "Codex",
    "Claude",
  ]);
  await dialog.getByRole("radio", { name: "Claude" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Send to Claude" }).click();
  await dialog.waitFor();
  assert.equal(sent.length, 0, "the first message to a tool waits for Send");
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await dialog.getByText("Press Install in Claude").waitFor();
  assert.equal(sent.length, 1);
  installed = true;
  await dialog.getByText("Press Enter in Claude to send it").waitFor();
  assert.equal(sent.length, 2, "it goes on by itself once Claude is ready");
  assert.deepEqual(sent[0], sent[1]);
  assert.equal(sent[0].agent, "claude");
  assert.equal(sent[0].example.data.members[0].name, "Grace");
  assert.match(sent[0].text, /^Why does.*get_team_usage/s);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

  const callAs = (name) =>
    fetch(`${examples.origin}/mcp/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: 1,
        method: "tools/call",
        params: { name: "get_team_usage", arguments: {} },
      }),
    });

  await callAs("codex");
  await page.waitForTimeout(500);
  await dialog.getByText("Press Enter in Claude to send it").waitFor();
  await callAs("claude");
  await dialog.getByText("Claude called get_team_usage").waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { platforms } from "../platforms.js";

let server: PreviewServer;
let browser: Browser;
let page: Page;

const open = async (
  width = 1280,
  height = 900,
  colorScheme: "light" | "dark" = "light",
  reducedMotion: "reduce" | "no-preference" = "reduce",
) => {
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width, height },
    reducedMotion,
    colorScheme,
  });
  const fresh = await context.newPage();
  await fresh.goto(server.resolvedUrls?.local[0] ?? "");
  await fresh.getByRole("heading", { level: 1 }).waitFor();
  return fresh;
};

beforeAll(async () => {
  execFileSync(process.execPath, [join(import.meta.dirname, "../build.mjs")]);
  server = await preview({
    root: join(import.meta.dirname, ".."),
    logLevel: "error",
    preview: { host: "127.0.0.1", port: 0 },
  });
  browser = await chromium.launch({
    channel: process.env.MOUNTAN_BROWSER ?? "chrome",
    args: ["--no-sandbox"],
  });
});

afterEach(() => page.context().close());

afterAll(async () => {
  await browser.close();
  await server.close();
});

const darken = () =>
  page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
    for (const running of document.getAnimations())
      if (running instanceof CSSTransition) running.finish();
  });

const copied = () => page.evaluate(() => navigator.clipboard.readText());

const region = (name: RegExp) => page.getByRole("region", { name });

const still = async (frame: Locator) => {
  let before = "";
  for (let same = 0; same < 4;) {
    const now = JSON.stringify(await frame.boundingBox());
    same = now === before ? same + 1 : 0;
    before = now;
    await page.waitForTimeout(50);
  }
};

test("pointing at a tool explains what it can show", async () => {
  page = await open();
  const tools = page.getByRole("list", { name: "Where it opens" });
  expect(await tools.getByRole("listitem").count()).toBe(platforms.length);
  for (const { name, note } of platforms) {
    await tools.getByText(name, { exact: true }).hover();
    await page
      .locator("[data-slot=tool-note]")
      .filter({ hasText: note })
      .waitFor();
  }
});

test("the lines of the diagram rest until someone points at a tool", async () => {
  page = await open();
  const flow = page.locator("#flow");

  const drawn = () =>
    flow.locator("path[pathLength]").evaluateAll(
      (paths) =>
        paths.filter((path) => {
          const { opacity } = getComputedStyle(path);
          return opacity !== "0" || path.getAnimations().length > 0;
        }).length,
    );

  await flow.scrollIntoViewIfNeeded();
  await page.mouse.move(1, 1);
  await page.waitForTimeout(400);
  for (let look = 0; look < 6; look++) {
    expect(await drawn()).toBe(0);
    await page.waitForTimeout(200);
  }
  const tools = page.getByRole("list", { name: "Where it opens" });
  await tools.getByText(platforms[0].name, { exact: true }).hover();
  await expect.poll(drawn).toBe(1);
  await page.mouse.move(1, 1);
  await expect.poll(drawn).toBe(0);
});

test("the tabs at the top open working apps", async () => {
  page = await open(1440, 1000);
  await page.getByRole("tab", { name: "Settings" }).click();
  const frame = page.getByRole("tabpanel").locator("iframe");
  const app = frame.contentFrame();
  await still(frame);
  await app.getByRole("slider", { name: "Limit" }).press("ArrowRight");
  await still(frame);
  await app.getByRole("button", { name: "Apply limit" }).click();
  await app.getByText("Applied").waitFor();
  await page.getByText("set the limit to 310").waitFor();
});

test("dragging the limit on mobile keeps the chart unselected and the card steady", async () => {
  page = await open(430, 932);
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await page.getByRole("tab", { name: "Settings" }).click();
  const frame = page.getByRole("tabpanel").locator("iframe");
  const app = frame.contentFrame();
  const slider = app.getByRole("slider", { name: "Limit" });
  await slider.waitFor();
  await frame.scrollIntoViewIfNeeded();
  await still(frame);
  const box = await slider.boundingBox();
  if (!box) throw new Error("The limit line is missing");

  const height = () => app.getByRole("main").evaluate((el) => el.clientHeight);

  const before = await height();
  const x = box.x + box.width / 2;
  const y = box.y + 12;
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 140, y }],
  });
  await expect
    .poll(async () => Number(await slider.getAttribute("aria-valuenow")))
    .toBeGreaterThan(740);
  expect(await height()).toBe(before);
  expect(
    await app
      .getByText("scraper-9")
      .evaluate((el) => getComputedStyle(el).userSelect),
  ).toBe("none");
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
});

test("every time range in the examples has data of its own", async () => {
  page = await open();
  const traffic = region(/^Show people/)
    .locator("iframe")
    .first();
  await traffic.scrollIntoViewIfNeeded();
  const app = traffic.contentFrame();
  for (const [name, requests] of [
    ["24 hours", "72,640"],
    ["7 days", "442,150"],
    ["6 hours", "17,720"],
  ]) {
    await still(traffic);
    await app.getByText(name, { exact: true }).click();
    await app.getByText(requests, { exact: true }).waitFor();
  }
});

test.each([390, 820, 1440])(
  "no working app is cut off at %i px",
  async (width) => {
    page = await open(width);
    const frames = page.locator("main iframe:not([inert] iframe)");
    for (const frame of await frames.all()) {
      if (!(await frame.isVisible())) continue;
      await frame.scrollIntoViewIfNeeded();
      await expect
        .poll(() => frame.getAttribute("aria-busy"), { timeout: 15_000 })
        .toBe("false");
      await still(frame);
      const hidden = await frame.evaluate((element) => {
        const { bottom, right } = element.getBoundingClientRect();
        let most = 0;
        for (
          let box = element.parentElement;
          box && box !== document.body;
          box = box.parentElement
        ) {
          if (getComputedStyle(box).overflowY !== "hidden") continue;
          const edge = box.getBoundingClientRect();
          most = Math.max(most, bottom - edge.bottom, right - edge.right);
        }
        return Math.round(most);
      });
      expect(hidden, (await frame.getAttribute("title")) ?? "").toBe(0);
    }
  },
);

test("the note under the drawing is as wide as the list of apps", async () => {
  page = await open();

  const edges = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return [left, right];
    });

  expect(await edges("[data-slot=tool-note]")).toEqual(
    await edges("ul[aria-label=Apps]"),
  );
});

const demo = () => page.getByRole("group", { name: "The local preview" });

test("the preview shows every state of an app", async () => {
  page = await open(390, 844);
  const app = demo().locator("iframe").last().contentFrame();

  const show = (name: string) => demo().getByRole("radio", { name }).click();

  await demo().scrollIntoViewIfNeeded();
  await app.getByText("Ada").waitFor();
  await show("Tool fails");
  await app.getByText(/503/).waitFor();
  await show("Loading");
  await app.getByText(/503/).waitFor({ state: "detached" });
  await show("No data");
  await app.getByText("Nobody on this team").waitFor();
  await show("Normal");
  await app.getByText("Ada").waitFor();
});

test("opening the page does not scroll to the preview", async () => {
  page = await open(1440);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the prompt is ready to copy, once, at the top", async () => {
  page = await open();
  const button = page.getByRole("button", { name: /prompt/i });
  expect(await button.count()).toBe(1);
  await button.click();
  await expect.poll(copied).toContain("npm install -D mountan");
  expect(await copied()).toContain("npm install --save-prod mountan");
  await page.getByText("Now paste it into your coding agent").waitFor();
});

test("the copied note goes 3 seconds after the last click", async () => {
  page = await open();
  const button = page.getByRole("button", { name: /prompt|paste/i });
  const note = page.getByText("Now paste it into your coding agent");
  await page.clock.install();
  await button.click();
  await note.waitFor();
  await page.clock.runFor(2000);
  await button.click();
  await page.waitForTimeout(100);
  await page.clock.runFor(2000);
  expect(await note.count()).toBe(1);
  await page.clock.runFor(1500);
  await note.waitFor({ state: "detached" });
  await page
    .getByRole("button", { name: "Copy prompt for your agent" })
    .waitFor();
});

test.each([320, 390, 768, 1440])(
  "the prompt button fits on one line, before and after, at %i px",
  async (width) => {
    page = await open(width);
    const button = page.getByRole("button", { name: /prompt|paste/i });

    const size = () =>
      button.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        fits: element.getBoundingClientRect().right <= innerWidth - 20,
      }));

    const whole = { height: 48, fits: true };
    expect(await size()).toEqual(whole);
    await button.click();
    await page.getByText("Now paste it into your coding agent").waitFor();
    await expect.poll(size).toEqual(whole);
  },
);

test.each([820, 1440, 1920, 2560])(
  "the big logo is centered and rests on the footer line at %i px",
  async (width) => {
    page = await open(width);
    const [left, right, gap, size] = await page.evaluate(() => {
      const logo = document
        .querySelector("[data-part=big-logo] > :first-child")!
        .getBoundingClientRect();
      const row = document.querySelector("footer nav")!;
      return [
        logo.left,
        innerWidth - logo.right,
        row.getBoundingClientRect().top - logo.bottom,
        logo.width,
      ];
    });
    expect(Math.abs(left - right)).toBeLessThan(18);
    expect(Math.abs(gap)).toBeLessThan(2);
    expect(size).toBeCloseTo(Math.min(width, 1442), -1);
  },
);

test.each([390, 700, 1440])(
  "the page ends with the footer at %i px",
  async (width) => {
    page = await open(width);
    const rest = await page.evaluate(
      () =>
        document.documentElement.scrollHeight -
        document.querySelector("footer")!.getBoundingClientRect().bottom -
        scrollY,
    );
    expect(Math.abs(rest)).toBeLessThan(2);
  },
);

test("the page and its apps are light on a dark system and turn dark together", async () => {
  page = await open(1440, 1000, "dark");
  const frame = page.getByRole("tabpanel").locator("iframe");
  await still(frame);

  const shades = async () => [
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    await frame
      .contentFrame()
      .locator("html")
      .evaluate((root) => getComputedStyle(root).colorScheme),
  ];

  await expect.poll(shades).toEqual(["rgb(247, 247, 247)", "light"]);
  await darken();
  await expect.poll(shades).toEqual(["rgb(12, 12, 12)", "dark"]);
});

test.each([390, 1440, 1513])(
  "the line under the last tab reaches the side line at %i px",
  async (width) => {
    page = await open(width);
    await page.getByRole("tab", { name: "Booking" }).click();
    const gap = await page.evaluate(() => {
      const tab = document.querySelector("#top [role=tab][data-active]")!;
      let side = tab.parentElement!;
      while (getComputedStyle(side).borderRightWidth === "0px")
        side = side.parentElement!;
      const inner = side.getBoundingClientRect().right - 1;
      const line = tab.lastElementChild!.getBoundingClientRect().right;
      return Math.round(inner) - Math.round(line);
    });
    expect(gap).toBe(0);
  },
);

test("the header and the footer lead to GitHub", async () => {
  page = await open();
  const github = page.getByRole("link", { name: "Mountan on GitHub" });
  expect(
    await github.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    ),
  ).toEqual(Array(2).fill("https://github.com/dks333/mountan"));
});

test("the app in the last section turns dark and light with it", async () => {
  page = await open(1440, 900);
  const end = page.locator("section[aria-labelledby=cta-title]");

  const night = () =>
    end
      .locator("[title='Traffic in dark mode']")
      .evaluate(
        (frame) =>
          getComputedStyle(frame.parentElement!.parentElement!).opacity,
      );

  const rise = (share: number) =>
    end.evaluate((section, share) => {
      scrollBy(0, section.getBoundingClientRect().top - innerHeight * share);
    }, share);

  await rise(0.7);
  await end.locator("iframe[aria-busy=false]").nth(1).waitFor();
  await end.evaluate((section) => {
    new MutationObserver(() => {
      section.setAttribute("data-reopened", "");
    }).observe(section, { subtree: true, attributeFilter: ["aria-busy"] });
  });

  for (const [share, opacity] of [
    [0.7, "0"],
    [0.3, "1"],
    [0.7, "0"],
  ] as const) {
    await rise(share);
    await expect.poll(night).toBe(opacity);
  }

  expect(await end.getAttribute("data-reopened")).toBeNull();
});

test("the AI tools beside the examples are buttons of one size", async () => {
  page = await open(1440, 1000);
  const sizes = await page
    .getByRole("button", { name: /^Show it in/ })
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { width, height } = button.getBoundingClientRect();
        return `${width} x ${height}`;
      }),
    );
  expect(sizes).toHaveLength(7);
  expect(new Set(sizes).size).toBe(1);
});

test.each(["light", "dark"] as const)(
  "every keyboard stop has the same ring in %s mode",
  async (scheme) => {
    page = await open(1440, 1000, scheme);
    if (scheme === "dark") await darken();
    const rings = new Set<string>();
    for (let stop = 0; stop < 60; stop++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const at = document.activeElement;
        for (const running of at?.getAnimations() ?? []) running.finish();
        if (!at || at === document.body || at.tagName === "IFRAME") return;
        const { outlineColor, outlineStyle, outlineWidth } =
          getComputedStyle(at);
        const under = at.closest("[style*='--dark']") ? "end" : "page";
        return `${under} ${outlineWidth} ${outlineStyle} ${outlineColor}`;
      });
      if (ring) rings.add(ring);
    }
    const onPage = [...rings].filter((ring) => ring.startsWith("page"));
    expect(onPage).toEqual([
      `page 2px solid ${scheme === "light" ? "rgb(23, 23, 23)" : "rgb(242, 242, 242)"}`,
    ]);
  },
  30_000,
);

test("a question opens by keyboard", async () => {
  page = await open();
  const question = page.getByRole("button", {
    name: "Do I need my own MCP server?",
  });
  await question.focus();
  await page.keyboard.press("Enter");
  expect(await question.getAttribute("aria-expanded")).toBe("true");
  await page.getByText(/^Yes, to use it in an AI tool/).waitFor();
});

test("the menu on a phone opens, leads to a section and closes", async () => {
  page = await open(390, 844);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Preview" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(3000);
});

test.each([360, 390, 768, 1024, 1440])(
  "nothing is wider than a %i px window",
  async (width) => {
    page = await open(width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  },
);

test("every link leads to a section or the docs", async () => {
  page = await open();
  const targets = await page.evaluate(() =>
    [...document.links].map((link) => link.getAttribute("href") ?? ""),
  );
  expect(targets).toContain("/docs");
  for (const target of targets)
    expect(target).toMatch(/^(#|\/docs|https:\/\/(x|github)\.com\/)/);
  const docs = join(import.meta.dirname, "../../docs");

  const headings = (name: string) =>
    [
      ...readFileSync(join(docs, `${name}.md`), "utf8").matchAll(/^## (.+)$/gm),
    ].map(
      ([, title]) =>
        /\{#(.+)\}$/.exec(title)?.[1] ??
        title.toLowerCase().replaceAll(" ", "-"),
    );

  for (const target of targets) {
    if (target.startsWith("#"))
      expect(await page.locator(target).count(), target).toBe(1);
    if (target.startsWith("/docs/") && !target.endsWith(".txt")) {
      const [name, heading] = target.slice(6).split("#");
      const found = headings(name);
      if (heading) expect(found, target).toContain(heading);
    }
  }
});

test("the examples at the top change until someone uses one", async () => {
  page = await open(1440, 1000, "light", "no-preference");
  const bar = page.locator("#top [class*=animate-load]");
  await page
    .getByRole("tab", { name: "Settings", selected: true })
    .waitFor({ timeout: 12_000 });
  await bar.waitFor();
  const app = page.getByRole("tabpanel").locator("iframe").contentFrame();
  await app.getByRole("slider", { name: "Limit" }).focus();
  await bar.waitFor({ state: "detached" });
  await page.getByRole("tab", { name: "Settings", selected: true }).waitFor();
});

test("choosing an example keeps it open", async () => {
  page = await open(390, 844, "light", "no-preference");
  const bar = page.locator("#top [class*=animate-load]");
  await bar.waitFor();
  await page.getByRole("tab", { name: "Planning" }).click();
  await bar.waitFor({ state: "detached" });
  await page.getByRole("tab", { name: "Planning", selected: true }).waitFor();
});

test.each([
  [390, "light"],
  [820, "light"],
  [1440, "light"],
  [390, "dark"],
  [1440, "dark"],
] as const)(
  "text at %i px is large and clear enough to read in %s mode",
  async (width, scheme) => {
    page = await open(width, 900, scheme);
    if (scheme === "dark") await darken();

    const weak = await page.evaluate(() => {
      const canvas = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      });
      if (!canvas) return ["no canvas"];

      const read = (color: string) => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        return [...canvas.getImageData(0, 0, 1, 1).data];
      };

      const over = (top: number[], under: number[], opacity = 1) => {
        const share = (top[3] / 255) * opacity;
        return under.map((value, index) =>
          index === 3 ? 255 : top[index] * share + value * (1 - share),
        );
      };

      const light = (color: number[]) => {
        const [red, green, blue] = color.map((value) => {
          const part = value / 255;
          return part <= 0.04045
            ? part / 12.92
            : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };

      const found: string[] = [];
      for (const element of document.querySelectorAll("body :not(svg *)")) {
        const text = [...element.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent?.trim())
          .join("");
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        if (!text || box.width <= 1 || style.visibility === "hidden") continue;
        let zoom = 1;
        let opacity = 1;
        const layers: string[] = [];
        for (let at: Element | null = element; at; at = at.parentElement) {
          const own = getComputedStyle(at);
          zoom *= Number(own.zoom) || 1;
          opacity *= Number(own.opacity);
          layers.unshift(own.backgroundColor);
        }
        if (opacity < 0.05 || element.closest("[inert], :disabled")) continue;
        const under = layers.reduce(
          (below, layer) => over(read(layer), below),
          [255, 255, 255, 255],
        );
        const size = parseFloat(style.fontSize) * zoom;
        const [low, high] = [
          light(under),
          light(over(read(style.color), under, opacity)),
        ].sort((a, b) => a - b);
        const contrast = (high + 0.05) / (low + 0.05);
        if (size < 11.9 || contrast < (size >= 24 ? 3 : 4.5))
          found.push(`${text}: ${size}px, ${contrast.toFixed(2)}`);
      }
      return found;
    });

    expect(weak).toEqual([]);
  },
);

import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadProject } from "../../src/apps/load.js";
import { appSchema } from "../../src/apps/schema.js";

const docs = join(import.meta.dirname, "..");
const root = join(docs, "..");
const pages = readdirSync(docs).filter((file) => /\.mdx?$/.test(file));

const read = (file: string) => readFileSync(join(docs, file), "utf8");

const config = JSON.parse(read("docs.json")) as {
  navigation: { groups: { pages: string[] }[] };
  redirects: { source: string; destination: string }[];
};
const names = pages.map((page) => page.replace(/\.mdx?$/, ""));

test("the menu has every page once, and old addresses lead to one", () => {
  const menu = config.navigation.groups.flatMap((group) => group.pages);
  expect(menu.toSorted()).toEqual(names.toSorted());
  for (const { source, destination } of config.redirects) {
    expect(names).toContain(destination.slice(1));
    expect(names).not.toContain(source.slice(1));
  }
});

test("links between pages work, and none leads to the private repository", () => {
  for (const page of pages) {
    const text = read(page);
    expect(text, page).not.toContain("dks333");
    for (const [, name] of text.matchAll(/(?:\]\(|href=")\/([\w-]+)/g))
      expect(names, page).toContain(name);
  }
});

test("one line of code is inline, and more lines have a file name", () => {
  for (const page of pages)
    for (const [, meta, code] of read(page).matchAll(
      /^ *```(\w.*)\n([^]*?)\n *```$/gm,
    ))
      expect(meta, page).toMatch(
        code.includes("\n") ? /^\w+ .*title="/ : /^\w+ (inline|title=".*")$/,
      );
});

test("the reference names every field of an app", () => {
  const reference = read("reference.md");
  for (const field of Object.keys(appSchema.shape))
    expect(reference).toContain(`<ResponseField name="${field}"`);
});

test("the complete apps in the docs, the readme and the guide can be bundled", async () => {
  const files = [join(docs, "apps.md"), join(root, "readme.md")];
  const codes = [...files, join(root, "guide/2-build.md")].map(
    (file) =>
      /```tsx[^\n]*\n([^]*?export default[^]*?)\n *```/.exec(
        readFileSync(file, "utf8"),
      )?.[1] ?? "",
  );
  const dir = mkdtempSync(join(tmpdir(), "mountan-docs-"));
  codes.forEach((code, index) => {
    writeFileSync(join(dir, `app-${index}.tsx`), code);
  });
  const { apps } = await loadProject(dir);
  expect(apps).toHaveLength(3);
});

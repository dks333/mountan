import { defineConfig } from "vitest/config";

const common = { testTimeout: 120_000, hookTimeout: 120_000 };

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          ...common,
          name: "unit",
          include: ["{src/*,docs,examples,landing}/tests/*.test.{ts,mjs}"],
        },
      },
      {
        test: {
          ...common,
          name: "browser",
          include: ["{src/*,landing}/tests/*.browser.{ts,mjs}"],
        },
      },
      {
        test: {
          ...common,
          name: "package",
          include: ["scripts/tests/package.test.mjs"],
        },
      },
    ],
  },
});

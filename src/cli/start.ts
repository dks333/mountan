import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { FOLDER } from "../apps/load.js";
import { interactive, say, short } from "./say.js";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
const EXAMPLE = ["team-usage.tsx", "styles.css"];

async function ask(question: string) {
  const lines = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return (await lines.question(question)).trim();
  } finally {
    lines.close();
  }
}

export async function withAgent(bin: "claude" | "codex" | null) {
  const prompt = `${readFileSync(join(PACKAGE, "PROMPT.md"), "utf8").trim()}\n\nThe \`guide\` folder is ${join(PACKAGE, "guide")}. To run Mountan, use: node "${join(PACKAGE, "dist", "cli.js")}"`;
  if (!bin) {
    say(prompt);
    return;
  }
  process.exitCode = await new Promise<number>((done, fail) => {
    const child = spawn(bin, [prompt], { stdio: "inherit" });
    child.once("error", (error: NodeJS.ErrnoException) => {
      fail(
        error.code === "ENOENT"
          ? new Error(
              `Could not start "${bin}". Run "dev --prompt" and paste the prompt into your agent instead`,
            )
          : error,
      );
    });
    child.once("close", (code) => {
      done(code ?? 1);
    });
  });
}

export async function start(
  wanted: string | undefined,
  example: boolean,
): Promise<string | null> {
  if (!example) {
    if (!interactive)
      throw new Error(
        `There is no ${FOLDER} folder here yet. Run "dev --example" to start from an example, or "dev --claude" to let an agent suggest and build an app`,
      );
    const answer = await ask(
      `There is no ${FOLDER} folder here yet. How do you want to start?\n\n  1  Claude Code reads this product, suggests apps and builds the one you pick\n  2  The same with Codex\n  3  Start from an example\n\n1, 2 or 3: `,
    );
    if (answer === "1" || answer === "2") {
      await withAgent(answer === "1" ? "claude" : "codex");
      return null;
    }
    if (answer !== "3") return null;
  }
  const dir = resolve(wanted ?? FOLDER);
  mkdirSync(dir, { recursive: true });
  for (const name of EXAMPLE)
    if (!existsSync(join(dir, name)))
      copyFileSync(join(PACKAGE, "examples", FOLDER, name), join(dir, name));
  say(`Made ${EXAMPLE.map((name) => short(join(dir, name))).join(", ")}\n`);
  return dir;
}

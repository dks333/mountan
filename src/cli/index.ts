import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { explain } from "../apps/load.js";
import { check } from "./check.js";
import { dev } from "./dev.js";
import { folder, folderHere } from "./folders.js";
import { say } from "./say.js";
import { start, withAgent } from "./start.js";
import { writeViews } from "./write.js";

const HELP = `Mountan: React views for the tools of your MCP server

  mountan dev      Opens your apps the way people will see them, and updates when you save
  mountan build    Writes each app to mcp-apps/dist, for your server to import

The apps live in a folder called mcp-apps, one file per app, in subfolders if you like. Options, all optional:

  --claude          First time: let Claude Code read your product, suggest apps and build one
  --codex           The same with Codex
  --prompt          The same with any other agent: prints the prompt to paste
  --example         First time: start from an example
  --check           Check every app in every state, print what is wrong, and stop
  --dir <folder>    Use another folder. Works with build too
  --port <n>        Default 4311
  --no-open         Do not open the browser

Not installed? Put npx in front, or run: npm install -D mountan`;

const OPTIONS = {
  dir: { type: "string" },
  port: { type: "string" },
  claude: { type: "boolean" },
  codex: { type: "boolean" },
  prompt: { type: "boolean" },
  example: { type: "boolean" },
  check: { type: "boolean" },
  open: { type: "boolean", default: true },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
} as const;

const parse = () =>
  parseArgs({ allowPositionals: true, allowNegative: true, options: OPTIONS });

type Options = ReturnType<typeof parse>["values"];

async function preview(options: Options) {
  const { claude, codex, prompt, example } = options;
  if ([claude, codex, prompt, example].filter(Boolean).length > 1)
    throw new Error(
      "Pass only one of --claude, --codex, --prompt and --example",
    );
  if (claude || codex || prompt) {
    await withAgent(claude ? "claude" : codex ? "codex" : null);
    return;
  }
  const dir = folder(options.dir) ?? (await start(options.dir, !!example));
  if (!dir) return;
  if (options.check) await check(dir);
  else await dev(dir, { port: options.port, open: options.open });
}

async function build(options: Options) {
  const files = await writeViews(folderHere(options.dir));
  if (!files.length) throw new Error("There are no apps to build yet");
  say(`Wrote ${files.join(", ")}`);
}

const versionOf = (file: string) =>
  (JSON.parse(readFileSync(file, "utf8")) as { version: string }).version;

async function main() {
  const { values: options, positionals } = parse();
  const [command = "dev", ...rest] = positionals;
  const run = { dev: preview, build }[command];

  if (options.version)
    say(versionOf(fileURLToPath(new URL("../package.json", import.meta.url))));
  else if (options.help) say(HELP);
  else if (!run || rest.length) {
    console.error(HELP);
    process.exitCode = 1;
  } else await run(options);
}

main().catch((error: unknown) => {
  console.error(`Error: ${explain(error)}`);
  process.exit(1);
});

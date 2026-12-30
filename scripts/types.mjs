import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const OUT = "dist/types";
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "-p", "scripts/tsconfig.types.json"],
  { stdio: "inherit" },
);
for (const file of readdirSync(OUT, { recursive: true }))
  if (
    file.endsWith(".ts") &&
    /from ["'](zod|@modelcontextprotocol)/.test(
      readFileSync(`${OUT}/${file}`, "utf8"),
    )
  )
    throw new Error(`${file} needs a package that users do not have`);

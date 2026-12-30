import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import {
  BRIDGE_HEADER,
  HELLO,
  isPreview,
  noteBridge,
  POINTER,
} from "./home.js";

type Rpc = { id?: string | number; method?: string; params?: unknown };

const EVERY = 1000;
let known = "";

const say = (message: object) => {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
};

function current(): string | null {
  try {
    const { url } = JSON.parse(readFileSync(POINTER, "utf8")) as {
      url: string;
    };
    return isPreview(url) ? url : null;
  } catch {
    return null;
  }
}

async function ask(message: Rpc): Promise<Rpc & { result?: unknown }> {
  const url = current();
  if (!url) throw new Error("No preview has run yet");
  const answer = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", [BRIDGE_HEADER]: "1" },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(20_000),
  });
  return (await answer.json()) as Rpc;
}

const EMPTY: Record<string, object> = {
  "tools/list": { tools: [] },
  "resources/list": { resources: [] },
  "resources/templates/list": { resourceTemplates: [] },
};

async function reply(message: Rpc) {
  const { id, method = "", params } = message;
  if (id === undefined) return;
  if (method === "initialize") {
    const { protocolVersion } = params as { protocolVersion: string };
    say({
      id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: true }, resources: {} },
        serverInfo: { name: "mountan-preview", version: "1.0.0" },
      },
    });
    return;
  }
  if (method === "ping") {
    say({ id, result: {} });
    return;
  }
  if (!/^(tools|resources)\//.test(method)) {
    say({ id, error: { code: -32601, message: `Unknown method: ${method}` } });
    return;
  }
  try {
    say(await ask(message));
  } catch {
    say(
      method in EMPTY
        ? { id, result: EMPTY[method] }
        : {
            id,
            error: {
              code: -32000,
              message: "The preview is not running. Run mountan dev again",
            },
          },
    );
  }
}

async function watch() {
  const now = await ask({ id: 0, method: HELLO }).then(
    ({ result }) => String(result),
    () => "",
  );
  if (now !== known) {
    known = now;
    say({ method: "notifications/tools/list_changed" });
  }
  setTimeout(() => void watch(), EVERY);
}

noteBridge();
createInterface({ input: process.stdin })
  .on("line", (line) => {
    if (!line.trim()) return;
    const message = JSON.parse(line) as Rpc;
    if (message.method === "notifications/initialized") void watch();
    void reply(message);
  })
  .on("close", () => process.exit(0));

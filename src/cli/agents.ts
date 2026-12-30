import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { extension } from "./bundle.js";
import { bridgeRan, HOME, put } from "./home.js";
import { openUrl } from "./open-url.js";
import { SERVER_NAME } from "./sample-server.js";

export const AGENT_IDS = [
  "codex",
  "claude",
  "vscode",
  "cursor",
  "antigravity",
  "t3",
] as const;

export type AgentId = (typeof AGENT_IDS)[number];

export type AgentInfo = {
  id: AgentId;
  name: string;
  installed: boolean;
  connected: boolean;
  removable: boolean;
  callsAs: AgentId;
};

export type Sent = {
  state: "sent" | "filled" | "copied" | "setup";
  text: string;
};

export type Preview = { url: string; bridged: boolean };

export type Message = Preview & { text: string };

type Agent = {
  name: string;
  apps: string[];
  home: string;
  callsAs?: AgentId;
  connected: (preview: Preview) => boolean | Promise<boolean>;
  send: (message: Message) => Promise<Sent>;
  remove?: () => Promise<void>;
};

const PATIENCE = { timeout: 30_000 };
const start = promisify(execFile);

const run = (bin: string, args: string[]) => start(bin, args, PATIENCE);

const mac = process.platform === "darwin";
const windows = process.platform === "win32";

const at = (...parts: string[]) => join(homedir(), ...parts);

const encode = encodeURIComponent;

const configHome = windows
  ? (process.env.APPDATA ?? at("AppData", "Roaming"))
  : mac
    ? at("Library", "Application Support")
    : (process.env.XDG_CONFIG_HOME ?? at(".config"));

const appPath = (names: string[]) =>
  names
    .flatMap((name) => [
      `/Applications/${name}.app`,
      at("Applications", `${name}.app`),
    ])
    .find((path) => existsSync(path));

const openApp = (names: string[]) => {
  const path = mac ? appPath(names) : undefined;
  if (path) openUrl(path);
};

type Config = { mcpServers?: Record<string, unknown> };

function readConfig(file: string): Config {
  const text = existsSync(file) ? readFileSync(file, "utf8").trim() : "";
  if (!text) return {};
  try {
    return JSON.parse(text) as Config;
  } catch {
    throw new Error(`${file} is not valid JSON. Fix it, then send again`);
  }
}

export const entryIn = (file: string): unknown =>
  readConfig(file).mcpServers?.[SERVER_NAME];

export function writeEntry(file: string, entry: unknown) {
  const config = readConfig(file);
  const others = Object.fromEntries(
    Object.entries(config.mcpServers ?? {}).filter(([k]) => k !== SERVER_NAME),
  );
  const mcpServers =
    entry === undefined ? others : { ...others, [SERVER_NAME]: entry };
  mkdirSync(dirname(file), { recursive: true });
  const target = existsSync(file) ? realpathSync(file) : file;
  const draft = `${target}.mountan`;
  writeFileSync(
    draft,
    `${JSON.stringify({ ...config, mcpServers }, null, 2)}\n`,
    { mode: 0o600 },
  );
  renameSync(draft, target);
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const files = {
  claude: join(configHome, "Claude", "claude_desktop_config.json"),
  cursor: at(".cursor", "mcp.json"),
  antigravity: at(".gemini", "config", "mcp_config.json"),
  vscode: join(configHome, "Code", "User", "mcp.json"),
};

const inFile = (file: string, entryFor: (url: string) => unknown) => ({
  connected: (url: string) => same(entryIn(file), entryFor(url)),
  connect: (url: string) => {
    writeEntry(file, entryFor(url));
  },
  remove: async () => {
    writeEntry(file, undefined);
  },
});

const CHATGPT = ["ChatGPT", "Codex"];
const CODE = ["Visual Studio Code"];

const codexBin = () => {
  const app = mac ? appPath(CHATGPT) : undefined;
  return (
    ["Contents/Resources/codex-cli/bin/codex", "Contents/Resources/codex"]
      .map((path) => (app ? join(app, path) : ""))
      .find((path) => path && existsSync(path)) ?? "codex"
  );
};

const codex = {
  connected: async (url: string) => {
    try {
      const { stdout } = await run(codexBin(), [
        "mcp",
        "get",
        SERVER_NAME,
        "--json",
      ]);
      return stdout.includes(`"${url}"`);
    } catch {
      return false;
    }
  },
  connect: async (url: string) => {
    await run(codexBin(), ["mcp", "add", SERVER_NAME, "--url", url]);
  },
  remove: async () => {
    await run(codexBin(), ["mcp", "remove", SERVER_NAME]);
  },
};

const codeBin = () => {
  const app = mac ? appPath(CODE) : undefined;
  return app ? join(app, "Contents/Resources/app/bin/code") : "code";
};

const bridgeFile = () => fileURLToPath(new URL("./bridge.js", import.meta.url));

const claude = inFile(files.claude, () => ({
  command: process.execPath,
  args: [bridgeFile()],
}));

const isRunning = (name: string) =>
  run("pgrep", ["-x", name]).then(
    () => true,
    () => false,
  );

async function connectClaude(url: string): Promise<Sent> {
  if (!mac && !windows) {
    claude.connect(url);
    return {
      state: "setup",
      text: "Quit Claude and open it again. The chat opens by itself after that",
    };
  }
  if (mac && bridgeRan() && !(await isRunning("Claude"))) {
    openApp(["Claude"]);
    return {
      state: "setup",
      text: "Claude is starting. The chat opens by itself when it is ready",
    };
  }
  const file = join(HOME, `${SERVER_NAME}.mcpb`);
  put(file, extension(SERVER_NAME, readFileSync(bridgeFile(), "utf8")));
  openUrl(file);
  return {
    state: "setup",
    text: "Press Install in Claude. The chat opens by itself after that. Claude only needs this once",
  };
}

const antigravity = inFile(files.antigravity, (url) => ({ serverUrl: url }));

export const links = {
  codex: (text: string) =>
    `codex://new?prompt=${encode(text)}&path=${encode(process.cwd())}`,
  claude: (text: string) => `claude://claude.ai/new?q=${encode(text)}`,
  cursorInstall: (url: string) =>
    `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encode(Buffer.from(JSON.stringify({ url })).toString("base64"))}`,
  cursor: (text: string) =>
    `cursor://anysphere.cursor-deeplink/prompt?text=${encode(text)}`,
};

const agents: Record<AgentId, Agent> = {
  codex: {
    name: "Codex",
    apps: CHATGPT,
    home: at(".codex"),
    connected: ({ url }) => codex.connected(url),
    remove: codex.remove,
    async send({ url, text }) {
      if (!(await codex.connected(url))) await codex.connect(url);
      openUrl(links.codex(text));
      return { state: "filled", text: "Press Enter in Codex to send it" };
    },
  },
  claude: {
    name: "Claude",
    apps: ["Claude"],
    home: join(configHome, "Claude"),
    connected: ({ bridged }) => bridged,
    async send({ url, bridged, text }) {
      if (!bridged) return connectClaude(url);
      openUrl(links.claude(text));
      return { state: "filled", text: "Press Enter in Claude to send it" };
    },
  },
  vscode: {
    name: "VS Code",
    apps: CODE,
    home: at(".vscode"),
    connected: ({ url }) =>
      existsSync(files.vscode) &&
      readFileSync(files.vscode, "utf8").includes(`"${url}"`),
    async send({ url, text }) {
      if (windows)
        throw new Error("Sending to VS Code does not work on Windows yet");
      await run(codeBin(), [
        "--add-mcp",
        JSON.stringify({ name: SERVER_NAME, type: "http", url }),
      ]);
      await run(codeBin(), ["chat", "--mode", "agent", "--", text]);
      return {
        state: "sent",
        text: "Sent to VS Code. Press Allow there if it asks",
      };
    },
  },
  cursor: {
    name: "Grok Build",
    apps: ["Grok Build", "Cursor"],
    home: at(".cursor"),
    connected: ({ url }) =>
      (entryIn(files.cursor) as { url?: string } | undefined)?.url === url,
    remove: async () => {
      writeEntry(files.cursor, undefined);
    },
    async send({ url, bridged, text }) {
      if (!(await this.connected({ url, bridged }))) {
        openUrl(links.cursorInstall(url));
        return {
          state: "setup",
          text: "Press Install in Grok Build. The message opens by itself after that",
        };
      }
      openUrl(links.cursor(text));
      return {
        state: "filled",
        text: "Confirm the message in Grok Build to send it",
      };
    },
  },
  antigravity: {
    name: "Antigravity",
    apps: ["Antigravity"],
    home: at(".gemini"),
    connected: ({ url }) => antigravity.connected(url),
    remove: antigravity.remove,
    async send({ url }) {
      if (!antigravity.connected(url)) antigravity.connect(url);
      openApp(this.apps);
      return {
        state: "copied",
        text: "The message is copied. Paste it into a new chat in Antigravity",
      };
    },
  },
  t3: {
    name: "T3 Code",
    apps: ["T3 Code", "T3 Code (Beta)", "T3 Code (Alpha)"],
    home: at(".t3"),
    callsAs: "codex",
    connected: ({ url }) => codex.connected(url),
    remove: codex.remove,
    async send({ url }) {
      if (!(await codex.connected(url))) await codex.connect(url);
      openApp(this.apps);
      return {
        state: "copied",
        text: "The message is copied. Paste it into a new Codex chat in T3 Code",
      };
    },
  },
};

const callerOf = (id: AgentId) => agents[id].callsAs ?? id;

const addressedTo = <T extends Preview>(id: AgentId, preview: T): T => ({
  ...preview,
  url: `${preview.url}/${callerOf(id)}`,
});

export const listAgents = (preview: Preview): Promise<AgentInfo[]> =>
  Promise.all(
    AGENT_IDS.map(async (id) => {
      const agent = agents[id];
      const installed = mac ? !!appPath(agent.apps) : existsSync(agent.home);
      let connected = false;
      try {
        connected =
          installed && (await agent.connected(addressedTo(id, preview)));
      } catch {
        connected = false;
      }
      return {
        id,
        name: agent.name,
        installed,
        connected,
        removable: !!agent.remove,
        callsAs: callerOf(id),
      };
    }),
  );

export const sendTo = (id: AgentId, message: Message) =>
  agents[id].send(addressedTo(id, message));

export const removeFrom = async (id: AgentId) => {
  await agents[id].remove?.();
};

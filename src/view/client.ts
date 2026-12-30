import { App as McpApp } from "@modelcontextprotocol/ext-apps";
import type { ViewBoot } from "../boot.js";

export type Values = Record<string, unknown>;

export type ViewState = {
  status: "loading" | "ready" | "error";
  data: Values;
  args: Values;
  busy: boolean;
  message: string | null;
  theme: "light" | "dark";
  locale: string;
};

export type MountanView = {
  readonly boot: ViewBoot;
  readonly canAsk: boolean;
  getState: () => ViewState;
  subscribe: (listener: () => void) => () => void;
  reload: (args?: Values) => Promise<void>;
  callTool: (name: string, args?: Values) => Promise<Values>;
  tellAgent: (text: string) => Promise<boolean>;
  askAgent: (text: string) => Promise<boolean>;
  openLink: (url: string) => Promise<boolean>;
};

type Result = {
  isError?: boolean | undefined;
  content?: readonly { type: string; text?: unknown }[];
};

const textOf = ({ content = [] }: Result) =>
  content
    .flatMap(({ text }) => (typeof text === "string" ? text : []))
    .join("\n");

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export function createView(): MountanView {
  const boot = JSON.parse(
    document.getElementById("mountan-boot")!.textContent,
  ) as ViewBoot;
  const listeners = new Set<() => void>();
  let state: ViewState = {
    status: "loading",
    data: {},
    args: {},
    busy: false,
    message: null,
    theme: "light",
    locale: "en",
  };
  let latest = 0;

  const patch = (change: Partial<ViewState>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };

  const fail = (message: string) => {
    patch({ status: "error", busy: false, message });
  };

  const mcp = new McpApp(
    { name: `mountan-${boot.name}`, version: "1.0.0" },
    {},
    { autoResize: true },
  );

  const applyContext = () => {
    const context = mcp.getHostContext();
    const theme =
      context?.theme ??
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    for (const [name, value] of Object.entries(
      context?.styles?.variables ?? {},
    ))
      if (value && name.startsWith("--")) root.style.setProperty(name, value);
    patch({ theme, locale: context?.locale ?? navigator.language });
  };

  mcp.addEventListener("toolinput", ({ arguments: args }) => {
    patch({ args: args ?? {} });
  });
  mcp.addEventListener("toolresult", (result) => {
    latest++;
    if (result.isError) fail(textOf(result) || "The tool failed");
    else
      patch({
        status: "ready",
        busy: false,
        message: null,
        data: (result.structuredContent ?? {}) as Values,
      });
  });
  mcp.addEventListener("toolcancelled", () => {
    fail("The agent cancelled this");
  });
  mcp.addEventListener("hostcontextchanged", applyContext);

  async function callTool(name: string, args: Values = {}): Promise<Values> {
    const result = await mcp.callServerTool({ name, arguments: args });
    if (result.isError)
      throw new Error(textOf(result) || `${name} did not work`);
    return (result.structuredContent ?? {}) as Values;
  }

  mcp.connect().then(applyContext, (error: unknown) => {
    fail(`Could not connect to the AI tool: ${messageOf(error)}`);
  });

  return {
    boot,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async reload(change = {}) {
      const mine = ++latest;
      const args = { ...state.args, ...change };
      patch({ busy: true, args, message: null });
      try {
        const data = await callTool(boot.tool, args);
        if (mine === latest) patch({ status: "ready", busy: false, data });
      } catch (error) {
        if (mine === latest) patch({ busy: false, message: messageOf(error) });
      }
    },
    callTool,
    async tellAgent(text) {
      if (!mcp.getHostCapabilities()?.updateModelContext) return false;
      try {
        await mcp.updateModelContext({ content: [{ type: "text", text }] });
        return true;
      } catch {
        return false;
      }
    },
    get canAsk() {
      return Boolean(mcp.getHostCapabilities()?.message);
    },
    async askAgent(text) {
      try {
        const { isError } = await mcp.sendMessage({
          role: "user",
          content: [{ type: "text", text }],
        });
        return !isError;
      } catch {
        return false;
      }
    },
    async openLink(url) {
      try {
        return !(await mcp.openLink({ url })).isError;
      } catch {
        return false;
      }
    },
  };
}

import {
  AppBridge,
  PostMessageTransport,
  type McpUiHostContext,
  type McpUiStyles,
} from "@modelcontextprotocol/ext-apps/app-bridge";
import type { Mode } from "./address.js";
import type { ToolResult } from "./sample.js";
import type { Values } from "./ui/lib/shape.js";

type Options = {
  frame: HTMLIFrameElement;
  view: string;
  result: ToolResult | null;
  args: Values;
  theme: () => Mode;
  tool: (name: string, args: Values) => ToolResult;
  log: (kind: string, text: string) => void;
  variables: (() => Record<string, string>) | undefined;
  size: { min: number; max: number } | undefined;
  onSize: (height: number, clipped: boolean) => void;
};

const textOf = (content: readonly { type: string; text?: unknown }[] = []) =>
  content
    .flatMap(({ text }) => (typeof text === "string" ? text : []))
    .join("\n");

export async function embed(o: Options) {
  const { frame, size } = o;

  const context = (): McpUiHostContext => ({
    theme: o.theme(),
    locale: navigator.language,
    platform: "web",
    displayMode: "inline",
    ...(o.variables
      ? { styles: { variables: o.variables() as McpUiStyles } }
      : {}),
  });

  const bridge = new AppBridge(
    null,
    { name: "mountan-preview", version: "1.0.0" },
    {
      serverTools: {},
      openLinks: {},
      updateModelContext: { text: {} },
      message: { text: {} },
    },
    { hostContext: context() },
  );
  bridge.oncalltool = async ({ name, arguments: args }) =>
    o.tool(name, args ?? {});
  bridge.addEventListener("sizechange", ({ height }) => {
    if (!height) return;
    const want = Math.ceil(height);
    const got = size ? Math.min(size.max, Math.max(size.min, want)) : want;
    o.onSize(got, want > got);
  });
  bridge.onopenlink = async ({ url }) => {
    if (!/^https?:/.test(url)) return { isError: true };
    window.open(url, "_blank", "noopener");
    return {};
  };
  bridge.onupdatemodelcontext = async ({ content }) => {
    o.log("App told the agent", textOf(content));
    return {};
  };
  bridge.onmessage = async ({ content }) => {
    o.log("App sent a message", textOf(content));
    return {};
  };
  bridge.addEventListener("initialized", () => {
    void bridge.sendToolInput({ arguments: o.args });
    if (o.result) void bridge.sendToolResult(o.result);
  });
  await bridge.connect(
    new PostMessageTransport(frame.contentWindow!, frame.contentWindow!),
  );
  frame.src = o.view;
  return {
    retheme: () => {
      bridge.setHostContext(context());
    },
    close: () => bridge.close(),
  };
}

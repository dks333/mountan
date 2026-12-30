import antigravityColor from "./marks/antigravity-color.svg";
import antigravity from "./marks/antigravity.svg";
import chatgpt from "./marks/chatgpt.svg";
import claudeCodeColor from "./marks/claude-code-color.svg";
import claudeCode from "./marks/claude-code.svg";
import claudeColor from "./marks/claude-color.svg";
import claude from "./marks/claude.svg";
import codexColor from "./marks/codex-color.svg";
import codex from "./marks/codex.svg";
import cursor from "./marks/cursor.svg";
import copilot from "./marks/github-copilot.svg";
import microsoftColor from "./marks/microsoft-copilot-color.svg";
import microsoft from "./marks/microsoft-copilot.svg";
import orca from "./marks/orca.svg";
import t3Color from "./marks/t3-code-color.svg";
import t3 from "./marks/t3-code.svg";
import vscodeColor from "./marks/vscode-color.svg";

export type Platform = {
  id: string;
  name: string;
  mark: string;
  colorMark: string;
  size?: number;
  shows: "view" | "some" | "text";
  note: string;
};

export const platforms: Platform[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    mark: chatgpt,
    colorMark: chatgpt,
    shows: "view",
    note: "Shows the app on the web and on the desktop.",
  },
  {
    id: "claude",
    name: "Claude",
    mark: claude,
    colorMark: claudeColor,
    shows: "view",
    note: "Shows the app on the web, on the desktop and on phones.",
  },
  {
    id: "codex",
    name: "Codex",
    mark: codex,
    colorMark: codexColor,
    shows: "some",
    note: "The desktop app shows the app. The terminal gets the text of your tool.",
  },
  {
    id: "claude-code",
    name: "Claude Code",
    mark: claudeCode,
    colorMark: claudeCodeColor,
    shows: "text",
    note: "Gets the text of your tool. Inside T3 Code, it shows the app.",
  },
  {
    id: "t3",
    name: "T3 Code",
    mark: t3,
    colorMark: t3Color,
    shows: "view",
    note: "Shows the app in Codex and Claude threads.",
  },
  {
    id: "cursor",
    name: "Grok Build",
    mark: cursor,
    colorMark: cursor,
    shows: "some",
    note: "Shows the app in the editor window. The Agents Window does not yet.",
  },
  {
    id: "vscode",
    name: "VS Code",
    mark: copilot,
    colorMark: vscodeColor,
    shows: "view",
    note: "Shows the app in Copilot Chat.",
  },
  {
    id: "m365",
    name: "Microsoft 365",
    mark: microsoft,
    colorMark: microsoftColor,
    shows: "view",
    note: "Copilot shows the app, up to 640 px tall.",
  },
  {
    id: "orca",
    name: "Orca",
    mark: orca,
    colorMark: orca,
    size: 1.3,
    shows: "some",
    note: "Its Chat UI shows the app with Claude and Codex. The terminal gets the text of your tool.",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    mark: antigravity,
    colorMark: antigravityColor,
    shows: "some",
    note: "The app shows the app. Its CLI and IDE get the text of your tool.",
  },
];

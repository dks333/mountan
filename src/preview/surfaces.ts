export type Surface = {
  id: string;
  name: string;
  width: number;
  size?: { min: number; max: number };
  known: string;
  page: { light: string; dark: string };
  variables?: { light: Record<string, string>; dark: Record<string, string> };
};

const vars = (
  bg: string[],
  text: string[],
  border: string[],
  more: Record<string, string> = {},
) => ({
  "--color-background-primary": bg[0],
  "--color-background-secondary": bg[1],
  "--color-background-tertiary": bg[2],
  "--color-text-primary": text[0],
  "--color-text-secondary": text[1],
  "--color-text-tertiary": text[2],
  "--color-border-primary": border[0],
  "--color-border-secondary": border[1],
  ...more,
});

const claude = {
  "--border-radius-md": "8px",
  "--font-mono": "ui-monospace, monospace",
};
export const SURFACES: Surface[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    width: 720,
    page: { light: "#ffffff", dark: "#212121" },
    known: "OpenAI publishes no sizes or colors, so this is approximate.",
  },
  {
    id: "codex",
    name: "Codex",
    width: 720,
    page: { light: "#ffffff", dark: "#181818" },
    known:
      "This is the desktop app. OpenAI publishes no sizes or colors, so this is approximate.",
  },
  {
    id: "claude",
    name: "Claude",
    width: 700,
    page: { light: "#faf9f5", dark: "#262624" },
    known:
      "The same in Claude and Cowork. Colors come from Claude's design guidelines. Claude cuts off very tall views, but does not say at what height.",
    variables: {
      light: vars(
        ["#ffffff", "#f5f4ed", "#faf9f5"],
        ["#141413", "#3d3d3a", "#73726c"],
        ["#1f1e1d66", "#1f1e1d4d"],
        claude,
      ),
      dark: vars(
        ["#30302e", "#262624", "#141413"],
        ["#faf9f5", "#c2c0b6", "#9c9a92"],
        ["#dedcd166", "#dedcd14d"],
        claude,
      ),
    },
  },
  {
    id: "t3",
    name: "T3 Code",
    width: 768,
    size: { min: 80, max: 2000 },
    page: { light: "#fcfcfc", dark: "#000000" },
    known:
      "Limits and colors come from T3 Code's source. It cuts views off at 2,000 px.",
    variables: {
      light: vars(
        ["#fcfcfc", "#ffffff", "#fafafa"],
        ["#18181b", "#71717a", "#71717a"],
        ["#e4e4e7", "#d4d4d8"],
      ),
      dark: vars(
        ["#000000", "#111111", "#ffffff08"],
        ["#f5f5f5", "#a3a3a3", "#a3a3a3"],
        ["#ffffff14", "#ffffff1c"],
      ),
    },
  },
  {
    id: "cursor",
    name: "Grok Build",
    width: 480,
    page: { light: "#ffffff", dark: "#181818" },
    known:
      "The chat is a side panel, so views are narrow. Its sizes and colors are not published, so this is approximate.",
  },
  {
    id: "vscode",
    name: "VS Code",
    width: 440,
    page: { light: "#ffffff", dark: "#1f1f1f" },
    known:
      "Copilot Chat is a side panel, so views are narrow. A message from the view waits in the input box until the user sends it.",
  },
  {
    id: "m365",
    name: "Microsoft 365",
    width: 720,
    size: { min: 1, max: 640 },
    page: { light: "#ffffff", dark: "#292929" },
    known:
      "Limits come from Microsoft's docs: 200 to 720 px wide and up to 640 px tall. The agent does not learn what the view tells it.",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    width: 640,
    size: { min: 1, max: 800 },
    page: { light: "#ffffff", dark: "#1b1b1b" },
    known:
      "The app shows views up to 800 px tall, as its docs say. Its CLI and IDE show text.",
  },
];

export const DEFAULT_SURFACE = SURFACES[0];

export const STATES = [
  { id: "normal", name: "Normal" },
  { id: "loading", name: "Loading" },
  { id: "empty", name: "No data" },
  { id: "error", name: "Tool fails" },
] as const;

export type StateId = (typeof STATES)[number]["id"];

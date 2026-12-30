declare module "virtual:apps" {
  import type { Example } from "mountan";

  const apps: {
    name: string;
    title: string;
    tool: string;
    examples: Record<string, Example>;
    view: string;
  }[];

  export default apps;
}

declare module "*.md?raw" {
  const text: string;

  export default text;
}

declare module "*.tsx?raw" {
  const text: string;

  export default text;
}

declare module "*.svg" {
  const url: string;

  export default url;
}

declare module "*.css";

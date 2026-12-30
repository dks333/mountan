import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const HOME = join(homedir(), ".mountan");
export const POINTER = join(HOME, "preview.json");
export const BRIDGE_HEADER = "x-mountan-bridge";
export const HELLO = "mountan/hello";

const NOTE = join(HOME, "bridge-ran");

export const isPreview = (url: string) =>
  /^http:\/\/127\.0\.0\.1:\d+\/mcp$/.test(url);

export function put(file: string, content: string | Buffer) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(file, content, { mode: 0o600 });
}

export const pointTo = (url: string) => {
  put(POINTER, JSON.stringify({ url }));
};

export const noteBridge = () => {
  put(NOTE, "");
};

export const bridgeRan = () => existsSync(NOTE);

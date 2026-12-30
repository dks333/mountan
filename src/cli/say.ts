import { relative } from "node:path";

export const say = (text: string) => {
  console.log(text);
};

export const short = (path: string) => relative(process.cwd(), path) || ".";

export const interactive = process.stdin.isTTY && process.stdout.isTTY;

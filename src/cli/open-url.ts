import { spawn } from "node:child_process";

export const openUrl = (url: string) => {
  const [bin, ...args] =
    process.platform === "darwin"
      ? ["open"]
      : process.platform === "win32"
        ? ["rundll32", "url.dll,FileProtocolHandler"]
        : ["xdg-open"];
  spawn(bin, [...args, url], { stdio: "ignore", detached: true })
    .on("error", () => {})
    .unref();
};

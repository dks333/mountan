import { spawn } from "node:child_process";
import { accessSync, constants, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

export function findChrome(): string | null {
  const { env, platform } = process;

  const ok = (p: string) => {
    try {
      accessSync(p, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  };

  const names =
    platform === "win32"
      ? ["chrome.exe", "msedge.exe"]
      : [
          "google-chrome",
          "google-chrome-stable",
          "chromium",
          "chromium-browser",
          "microsoft-edge",
        ];
  const fixed =
    platform === "darwin"
      ? ["Google Chrome", "Chromium", "Microsoft Edge", "Brave Browser"].map(
          (n) => `/Applications/${n}.app/Contents/MacOS/${n}`,
        )
      : platform === "win32"
        ? [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]
            .filter(Boolean)
            .flatMap((d) => [
              join(d!, "Google/Chrome/Application/chrome.exe"),
              join(d!, "Microsoft/Edge/Application/msedge.exe"),
            ])
        : [];
  return (
    [
      env.CHROME_PATH ?? "",
      ...fixed,
      ...(env.PATH ?? "")
        .split(delimiter)
        .flatMap((d) => names.map((n) => join(d, n))),
    ]
      .filter(Boolean)
      .find(ok) ?? null
  );
}

export async function withChrome<T>(
  bin: string,
  url: string,
  done: Promise<T>,
  ms: number,
): Promise<T> {
  const profile = mkdtempSync(join(tmpdir(), "mountan-chrome-"));
  const loose =
    process.getuid?.() === 0 || process.env.CI ? ["--no-sandbox"] : [];
  const child = spawn(
    bin,
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--window-size=1440,2000",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--no-proxy-server",
      ...loose,
      url,
    ],
    { stdio: "ignore" },
  );
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([
      done,
      new Promise<never>((_, no) => {
        timer = setTimeout(() => {
          no(new Error("Chrome took too long to check the apps"));
        }, ms);
        child.once("error", no);
        child.once("exit", (code) => {
          no(
            new Error(
              `Chrome stopped with code ${code} before the checks were done`,
            ),
          );
        });
      }),
    ]);
  } finally {
    clearTimeout(timer!);
    child.removeAllListeners("exit");
    const gone = new Promise((r) => child.once("exit", r));
    if (child.exitCode === null && child.pid) {
      child.kill();
      await Promise.race([gone, new Promise((r) => setTimeout(r, 3000))]);
    }
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    } catch {}
  }
}

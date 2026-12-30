import { loadProject } from "../apps/load.js";
import { findChrome, withChrome } from "./chrome.js";
import { say } from "./say.js";
import type { Report } from "./schemas.js";
import { idle, PreviewServer } from "./server.js";

const isBad = ({ findings }: Report) =>
  findings.some((f) => f.level === "error");

export function print(report: Report) {
  const { app, findings, states } = report;
  if (!findings.length) {
    say(`✓ ${app}: nothing wrong in ${states} situations`);
    return;
  }
  const lines = findings.map(
    (f) =>
      `    ${f.level === "error" ? "error" : "check"}  ${f.text}${f.where ? `  (${f.where})` : ""}`,
  );
  say(`${isBad(report) ? "✗" : "!"} ${app}\n${lines.join("\n")}`);
}

export async function check(dir: string) {
  const chrome = findChrome();
  if (!chrome)
    throw new Error("--check needs Chrome. Install it, or set CHROME_PATH");
  const project = await loadProject(dir);
  if (!project.apps.length) throw new Error("There are no apps to check yet");
  const left = new Set(project.apps.map((app) => app.name));
  const reports: Report[] = [];
  let finish: () => void;
  const done = new Promise<void>((ok) => {
    finish = ok;
  });
  const server = new PreviewServer(project, {
    ...idle,
    report(report) {
      if (!left.delete(report.app)) return;
      print(report);
      reports.push(report);
      if (!left.size) finish();
    },
  });
  await server.listen(0);
  try {
    await withChrome(
      chrome,
      `${server.origin}/#~check`,
      done,
      30_000 + left.size * 20_000,
    );
  } finally {
    await server.close();
  }
  if (reports.some(isBad)) process.exitCode = 1;
}

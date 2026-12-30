import { useEffect, useState, useSyncExternalStore } from "react";
import { checkApp, type Found } from "./checks.js";
import {
  act,
  exampleOf,
  messageOf,
  useSettledEdition,
  type App,
} from "./project.js";
import { store } from "./store.js";

type Result = Awaited<ReturnType<typeof checkApp>>;

const known = new Map<string, { view: string; findings: Found[] }>();
const { tell, subscribe } = store();
let news = 0;

export function useProblems() {
  useSyncExternalStore(subscribe, () => news);
  return (apps: App[]) => {
    const all = apps.flatMap((a) => {
      const seen = known.get(a.name);
      return [...a.findings, ...(seen?.view === a.view ? seen.findings : [])];
    });
    return { count: all.length, bad: all.some((f) => f.level === "error") };
  };
}

export const report = (app: App, { states, findings }: Result) =>
  act({
    do: "report",
    app: app.name,
    states,
    findings: [...app.findings.map((f) => ({ ...f, where: "" })), ...findings],
  });

const checked = new Map<string, Promise<Result>>();

function check(app: App, key: string) {
  const had = checked.get(key);
  if (had) return had;
  const sample = exampleOf(app);
  const job = new Promise((ok) => setTimeout(ok, 400)).then(() =>
    checkApp(app, sample),
  );
  checked.set(key, job);
  void job
    .then((r) => {
      known.set(app.name, { view: app.view, findings: r.findings });
      news++;
      tell();
      return report(app, r);
    })
    .catch(() => {});
  return job;
}

export type Checks = {
  findings: (Found | App["findings"][number])[];
  title: string;
  summary?: string;
};

const titleOf = ({ length }: unknown[], none: string) =>
  length ? `${length} ${length === 1 ? "problem" : "problems"}` : none;

export function useChecks(app: App): Checks {
  const edition = useSettledEdition();
  const key = `${app.view} ${edition} ${exampleOf(app).name}`;
  const [done, setDone] = useState<{ key: string; result: Result | string }>();

  useEffect(() => {
    let gone = false;

    const show = (result: Result | string) => {
      if (!gone) setDone({ key, result });
    };

    check(app, key).then(show, (error: unknown) => {
      show(messageOf(error));
    });
    return () => {
      gone = true;
    };
  }, [key]);

  const result = done?.key === key ? done.result : null;
  if (!result)
    return {
      findings: app.findings,
      title: titleOf(app.findings, "Checking"),
    };
  if (typeof result === "string")
    return {
      findings: app.findings,
      title: titleOf(app.findings, "Not checked"),
      summary: `The checks did not finish: ${result}`,
    };
  const findings = [...app.findings, ...result.findings];
  return {
    findings,
    title: titleOf(findings, `No problems in ${result.states} situations`),
  };
}

import "./preview.css";
import { TooltipProvider } from "./ui/tooltip.js";
import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { useAddress } from "./address.js";
import { AppPreview } from "./app-preview.js";
import { checkApp } from "./checks.js";
import { NoApps } from "./no-apps.js";
import { exampleOf, follow, refresh, state, useInfo } from "./project.js";
import { report } from "./use-checks.js";

const SETTLED = 60;

function Preview() {
  const { apps, project } = useInfo();
  const v = useAddress();
  const missing = apps.some((a) => a.name === v.app) ? "" : v.app;
  const app = apps.find((a) => a.name === v.app) ?? apps.at(0);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.switching = "";
    dataset.theme = v.theme;
    const timer = setTimeout(() => {
      delete dataset.switching;
    }, SETTLED);
    document.title = `${app?.title ?? project} - preview`;
    return () => {
      clearTimeout(timer);
    };
  }, [v.theme, app?.title, project]);

  return (
    <TooltipProvider>
      {app ? (
        <AppPreview key={app.name} app={app} missing={missing} />
      ) : (
        <NoApps />
      )}
    </TooltipProvider>
  );
}

async function checkAll() {
  for (const app of state.info.apps)
    await report(app, await checkApp(app, exampleOf(app)));
}

await refresh();
if (location.hash === "#~check") await checkAll();
else {
  const root = document.getElementById("app");
  if (root) createRoot(root).render(<Preview />);
  follow();
}

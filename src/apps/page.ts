import { createHash } from "node:crypto";
import type { Skeleton, ViewBoot } from "../boot.js";
import type { App } from "./schema.js";

const inlineScript = (code: string) =>
  code.replaceAll(/<\/(script)/gi, "<\\/$1").replaceAll("<!--", "<\\!--");

const inlineJson = (value: unknown) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

const render = (boot: ViewBoot, script: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${boot.title.replace(/[<&]/g, "")}</title></head>
<body><div id="root"></div>
<script type="application/json" id="mountan-boot">${inlineJson(boot)}</script>
<script type="module">${inlineScript(script)}</script>
</body></html>`;

const domainsOf = (app: App) => ({
  connectDomains: app.csp?.connectDomains ?? [],
  resourceDomains: app.csp?.resourceDomains ?? [],
});

export function renderPage(
  project: string,
  name: string,
  app: App,
  script: string,
  blobs: boolean,
  skeleton?: Skeleton,
): string {
  const boot: ViewBoot = {
    name,
    title: app.title,
    tool: app.tool,
    ...(skeleton ? { skeleton } : {}),
  };
  const { connectDomains, resourceDomains } = domainsOf(app);
  const csp = {
    connectDomains,
    resourceDomains: blobs ? [...resourceDomains, "blob:"] : resourceDomains,
  };
  const hash = createHash("sha256")
    .update(JSON.stringify(csp) + render(boot, script))
    .digest("hex")
    .slice(0, 12);
  return render(
    { ...boot, resource: { uri: `ui://${project}/${name}-${hash}.html`, csp } },
    script,
  );
}

export function strictPolicy(app: App, blobs: boolean): string {
  const files = domainsOf(app).resourceDomains.join(" ");
  return `script-src 'unsafe-inline' ${blobs ? "blob: " : ""}${files}`;
}

export function cspHeader(app: App, blobs: boolean): string {
  const { connectDomains, resourceDomains } = domainsOf(app);
  const files = resourceDomains.join(" ");
  return [
    `default-src 'none'`,
    `script-src 'unsafe-inline' 'unsafe-eval' ${blobs ? "blob: " : ""}${files}`,
    `worker-src ${blobs ? "blob:" : "'none'"}`,
    `style-src 'unsafe-inline' ${files}`,
    `img-src data: blob: ${files}`,
    `font-src ${files || "'none'"}`,
    `media-src data: blob: ${files}`,
    `connect-src ${connectDomains.join(" ") || "'none'"}`,
    `base-uri 'none'`,
    `form-action 'none'`,
    `frame-ancestors http://localhost:* http://127.0.0.1:*`,
    `sandbox allow-scripts allow-same-origin`,
  ].join("; ");
}

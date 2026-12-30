import type { ViewBoot } from "../boot.js";

export type ViewServer = {
  registerResource: (...args: any[]) => unknown;
};

const MIME = "text/html;profile=mcp-app";
const BOOT =
  /<script type="application\/json" id="mountan-boot">([\s\S]*?)<\/script>/;

export function attachView(
  server: ViewServer,
  view: string,
): { _meta: { ui: { resourceUri: string }; "ui/resourceUri": string } } {
  const text = BOOT.exec(view)?.[1];
  const boot = text ? (JSON.parse(text) as ViewBoot) : null;
  if (!boot?.resource)
    throw new Error(
      "This is not a view. Import the file that `mountan build` wrote for the app, such as mcp-apps/dist/usage.js",
    );
  const { uri, csp } = boot.resource;
  const _meta = { ui: { csp, prefersBorder: true } };
  server.registerResource(
    boot.title,
    uri,
    { mimeType: MIME, _meta },
    async () => ({ contents: [{ uri, mimeType: MIME, text: view, _meta }] }),
  );
  return { _meta: { ui: { resourceUri: uri }, "ui/resourceUri": uri } };
}

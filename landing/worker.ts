import { receive, type Events } from "./events.js";

const DOCS = "mountan.mintlify.site";

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  EVENTS?: Events;
};

const isDocs = (path: string) =>
  path === "/docs" || /^\/(docs|_mintlify|mintlify-assets)\//.test(path);

export default {
  fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === "/events") return receive(request, env.EVENTS);
    if (!isDocs(url.pathname)) return env.ASSETS.fetch(request);

    const headers = new Headers(request.headers);
    headers.delete("Cookie");
    headers.delete("Authorization");
    headers.set("X-Forwarded-Host", url.host);
    headers.set("X-Forwarded-Proto", "https");
    url.protocol = "https:";
    url.host = DOCS;
    url.port = "";
    return fetch(
      new Request(url, {
        method: request.method,
        headers,
        body: request.body,
        redirect: "manual",
      }),
    );
  },
};

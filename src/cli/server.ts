import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { z } from "zod";
import {
  explain,
  type LoadedApp,
  type Project,
  type View,
} from "../apps/load.js";
import { cspHeader, strictPolicy } from "../apps/page.js";
import type { Example } from "../apps/schema.js";
import { adviseOn } from "./advice.js";
import {
  AGENT_IDS,
  listAgents,
  removeFrom,
  sendTo,
  type AgentId,
  type AgentInfo,
  type Message,
  type Preview,
  type Sent,
} from "./agents.js";
import { writable, type Writable } from "./examples.js";
import { BRIDGE_HEADER, pointTo } from "./home.js";
import { INSPECTOR } from "./inspect.js";
import { SampleServer } from "./sample-server.js";
import {
  agentSchema,
  rpcSchema,
  sendSchema,
  taskSchema,
  type Finding,
  type Report,
} from "./schemas.js";

export type AppInfo = {
  name: string;
  folder: string;
  title: string;
  tool: string;
  file: string;
  view: string;
  findings: Finding[];
  examples: Record<string, Example>;
  writable: Writable;
};

export type Info = {
  project: string;
  version: number;
  error: string | null;
  apps: AppInfo[];
  opened: Record<string, { app: string; times: number }>;
};

export type Agents = {
  list: (preview: Preview) => Promise<AgentInfo[]>;
  send: (id: AgentId, message: Message) => Promise<Sent>;
  remove: (id: AgentId) => Promise<void>;
};

const real: Agents = { list: listAgents, send: sendTo, remove: removeFrom };

export type Tools = {
  openFile: (app: string) => Promise<void>;
  saveExample: (
    app: string,
    change: { name: string; example: Example },
  ) => Promise<void>;
  report: (report: Report) => void;
  log: (app: string, text: string) => void;
};

export const idle: Tools = {
  openFile: async () => {},
  saveExample: async () => {},
  report: () => {},
  log: () => {},
};

const WEB = fileURLToPath(new URL("./preview", import.meta.url));
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const MCP = new RegExp(`^/mcp(?:/(${AGENT_IDS.join("|")}))?$`);
const POSTS = new Set(["/api/do", "/api/send", "/api/remove"]);
const BRIDGE_GONE = 3500;
const BODY_LIMIT = 1024 * 1024;
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
};

const CLOSED = {
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "cross-origin-resource-policy": "same-origin",
};

const pagePolicy = (host: string, port: string) =>
  [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    `frame-src http://${host.startsWith("localhost") ? "127.0.0.1" : "localhost"}:${port}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

const send = (
  res: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer,
  headers: Record<string, string> = {},
) =>
  res
    .writeHead(status, {
      "content-type": type,
      "cache-control": "no-store",
      ...CLOSED,
      ...headers,
    })
    .end(body);

const json = (res: ServerResponse, status: number, body: unknown) =>
  send(res, status, "application/json", JSON.stringify(body));

async function read<T extends z.ZodType>(req: IncomingMessage, schema: T) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > BODY_LIMIT) throw new Error("The request is too large");
    parts.push(part);
  }
  return schema.parse(JSON.parse(Buffer.concat(parts).toString("utf8")));
}

const contentOf = (app: LoadedApp) =>
  JSON.stringify({ ...app, view: app.view?.html });

export class PreviewServer {
  origin = "";
  private version = 0;
  private error: string | null = null;
  private bridgeSeen = 0;
  private opened: Info["opened"] = {};
  private readonly samples = new SampleServer(
    () => this.project,
    () => `${this.origin} ${this.version}`,
    (app, caller) => {
      const times = (this.opened[caller]?.times ?? 0) + 1;
      this.opened = { ...this.opened, [caller]: { app, times } };
      this.notify();
    },
  );
  private readonly editions = new WeakMap<LoadedApp, string>();
  private readonly listeners = new Set<ServerResponse>();
  private readonly server = createServer((req, res) => {
    this.answer(req, res).catch((error: unknown) => {
      if (res.headersSent) res.destroy();
      else
        json(res, 400, {
          error: error instanceof Error ? error.message : String(error),
        });
    });
  });

  constructor(
    private project: Project,
    private readonly tools: Tools,
    private readonly agents: Agents = real,
  ) {}

  async listen(port: number) {
    await new Promise<void>((ok, no) => {
      this.server.once("error", no).listen(port, "127.0.0.1", ok);
    });
    const { port: given } = this.server.address() as AddressInfo;
    this.origin = `http://127.0.0.1:${given}`;
  }

  async close() {
    this.server.closeAllConnections();
    await new Promise((ok) => this.server.close(ok));
  }

  show(project: Project) {
    for (const app of project.apps) {
      const before = this.project.apps.find(({ name }) => name === app.name);
      if (before === app || !before?.view) continue;
      if (contentOf(before) === contentOf(app))
        this.editions.set(app, this.editionOf(before));
    }
    this.project = project;
    this.error = null;
    this.tell();
  }

  fail(error: string) {
    this.error = error;
    this.tell();
  }

  private tell() {
    this.version++;
    this.notify();
  }

  notify() {
    for (const res of this.listeners) res.write("data: changed\n\n");
  }

  private editionOf(app: LoadedApp): string {
    const had = this.editions.get(app);
    if (had) return had;
    const made = randomUUID();
    this.editions.set(app, made);
    return made;
  }

  private info(): Info {
    const { name, apps } = this.project;
    return {
      project: name,
      version: this.version,
      error: this.error,
      opened: this.opened,
      apps: apps.map((app) => ({
        name: app.name,
        folder: app.folder,
        title: app.title,
        tool: app.tool,
        file: relative(process.cwd(), app.file),
        view: `/view/${app.name}?${this.editionOf(app)}`,
        findings: adviseOn(app),
        examples: app.examples,
        writable: existsSync(app.file)
          ? writable(readFileSync(app.file, "utf8"), app.examples)
          : { fresh: false, parts: {} },
      })),
    };
  }

  private async answer(req: IncomingMessage, res: ServerResponse) {
    const host = req.headers.host ?? "";
    if (!LOCAL.test(host)) {
      json(res, 403, { error: "Unexpected Host header" });
      return;
    }
    const { pathname } = new URL(req.url ?? "/", this.origin);
    if (req.method === "POST" && (MCP.test(pathname) || POSTS.has(pathname))) {
      const { origin } = req.headers;
      if (
        (origin && origin !== `http://${host}`) ||
        !req.headers["content-type"]?.startsWith("application/json")
      ) {
        json(res, 403, { error: "Only the preview may ask for this" });
        return;
      }
      await this.post(pathname, req, res);
      return;
    }
    if (
      pathname.startsWith("/api/") &&
      req.headers["sec-fetch-site"] === "cross-site"
    ) {
      json(res, 403, { error: "Only the preview may ask for this" });
      return;
    }
    if (req.method !== "GET" || MCP.test(pathname)) {
      json(res, 405, { error: "Not allowed" });
      return;
    }
    if (pathname === "/healthz") json(res, 200, { pid: process.pid });
    else if (pathname === "/api/info") json(res, 200, this.info());
    else if (pathname === "/api/agents")
      json(res, 200, await this.agents.list(this.preview));
    else if (pathname === "/api/events") this.follow(res);
    else if (pathname.startsWith("/view/"))
      await this.view(res, pathname.slice(6));
    else this.file(res, pathname, host);
  }

  get preview(): Preview {
    return {
      url: `${this.origin}/mcp`,
      bridged: Date.now() - this.bridgeSeen < BRIDGE_GONE,
    };
  }

  private async post(
    pathname: string,
    req: IncomingMessage,
    res: ServerResponse,
  ) {
    const mcp = MCP.exec(pathname);
    if (mcp) {
      const bridged = !!req.headers[BRIDGE_HEADER];
      if (bridged) this.bridgeSeen = Date.now();
      const caller = bridged ? "claude" : (mcp[1] ?? "other");
      const { status, body } = await this.samples.answer(
        await read(req, rpcSchema),
        caller,
      );
      if (body) json(res, status, body);
      else res.writeHead(status, CLOSED).end();
    } else if (pathname === "/api/send") {
      const { agent, app, text, example } = await read(req, sendSchema);
      this.known(app);
      this.samples.use(app, example);
      pointTo(this.preview.url);
      json(res, 200, await this.agents.send(agent, { ...this.preview, text }));
    } else if (pathname === "/api/remove") {
      await this.agents.remove((await read(req, agentSchema)).agent);
      json(res, 200, { ok: true });
    } else {
      await this.run(await read(req, taskSchema));
      json(res, 200, { ok: true });
    }
  }

  private known(name: string) {
    if (!this.project.apps.some((app) => app.name === name))
      throw new Error(`No app "${name}"`);
  }

  private follow(res: ServerResponse) {
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      ...CLOSED,
    });
    res.write(": hello\n\n");
    this.listeners.add(res);
    res.on("close", () => this.listeners.delete(res));
  }

  private async view(res: ServerResponse, name: string) {
    const app = this.project.apps.find((a) => a.name === name);
    if (!app) {
      json(res, 404, { error: `No app "${name}"` });
      return;
    }
    const first = !app.view;
    let view: View;
    try {
      view = await app.build();
    } catch (error) {
      const text = explain(error);
      if (this.project.apps.includes(app)) this.fail(text);
      json(res, 500, { error: text });
      return;
    }
    if (first) this.notify();
    const html = view.html.replace(
      '<div id="root"></div>',
      () => `${INSPECTOR}<div id="root"></div>`,
    );
    send(res, 200, TYPES[".html"], html, {
      "content-security-policy": cspHeader(app, view.blobs),
      "content-security-policy-report-only": strictPolicy(app, view.blobs),
    });
  }

  private file(res: ServerResponse, pathname: string, host: string) {
    const name = pathname === "/" ? "index.html" : pathname.slice(1);
    const file = join(WEB, name);
    const type = TYPES[extname(name)];
    if (!/^(assets\/)?[\w-]+\.\w+$/.test(name) || !type || !existsSync(file)) {
      json(res, 404, { error: "Not found" });
      return;
    }
    send(res, 200, type, readFileSync(file), {
      "cache-control": "no-cache",
      ...(name === "index.html"
        ? {
            "content-security-policy": pagePolicy(
              host,
              new URL(this.origin).port,
            ),
          }
        : {}),
    });
  }

  private async run(task: z.infer<typeof taskSchema>) {
    const { tools } = this;
    this.known(task.app);
    if (task.do === "file") await tools.openFile(task.app);
    else if (task.do === "example") await tools.saveExample(task.app, task);
    else if (task.do === "log") tools.log(task.app, task.text);
    else tools.report(task);
  }
}

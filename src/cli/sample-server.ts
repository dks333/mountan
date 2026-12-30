import { HELLO } from "./home.js";
import {
  explain,
  type LoadedApp,
  type Project,
  type View,
} from "../apps/load.js";
import type { Example } from "../apps/schema.js";
import { answerTo } from "../preview/sample.js";
import { attachView } from "../server/attach.js";

type Values = Record<string, unknown>;

type Request = { id?: string | number; method?: string; params?: Values };

type Answer = { status: number; body?: unknown };

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const OLD_VIEW = /\/([\w-]+)-[0-9a-f]{12}\.html$/;

export const SERVER_NAME = "mountan-preview";

class Refused extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

const typeOf = (value: unknown) =>
  Array.isArray(value)
    ? { type: "array", items: {} }
    : value === null
      ? {}
      : { type: typeof value };

const inputOf = (examples: Example[]) => ({
  type: "object",
  properties: Object.fromEntries(
    examples
      .flatMap(({ args }) => Object.entries(args ?? {}))
      .map(([name, value]) => [
        name,
        {
          ...typeOf(value),
          description: `For example ${JSON.stringify(value)}`,
        },
      ]),
  ),
});

function viewOf({ html }: View) {
  let resource: Values = {};
  let read: () => Promise<{ contents: Values[] }>;
  const { _meta } = attachView(
    {
      registerResource: (name, uri, about: Values, reader: typeof read) => {
        resource = { name, uri, ...about };
        read = reader;
      },
    },
    html,
  );
  return { _meta, resource, read: () => read() };
}

async function builtFrom(apps: LoadedApp[]) {
  const views = await Promise.allSettled(apps.map((app) => app.build()));
  return apps.flatMap((app, i) => {
    const made = views[i];
    return made.status === "fulfilled" ? [{ app, view: made.value }] : [];
  });
}

export class SampleServer {
  private readonly sent = new Map<string, Example>();
  private times = 0;

  constructor(
    private readonly current: () => Project,
    private readonly edition: () => string,
    private readonly onCall: (app: string, caller: string) => void,
  ) {}

  use(app: string, example: Example) {
    this.sent.delete(app);
    this.sent.set(app, example);
    this.times++;
  }

  private apps() {
    const order = [...this.sent.keys()];
    return [...this.current().apps].sort(
      (a, b) => order.indexOf(b.name) - order.indexOf(a.name),
    );
  }

  private examplesOf(app: LoadedApp): Example[] {
    const sent = this.sent.get(app.name);
    return [...(sent ? [sent] : []), ...Object.values(app.examples)];
  }

  private async tools() {
    const tools = new Map<string, Values>();
    const apps = await builtFrom(this.apps());
    for (const { app, view } of apps)
      if (!tools.has(app.tool))
        tools.set(app.tool, {
          name: app.tool,
          title: app.title,
          description: `Shows "${app.title}" with sample data from the Mountan preview. Call it even if the data is made up.`,
          inputSchema: inputOf(this.examplesOf(app)),
          annotations: { readOnlyHint: true, openWorldHint: false },
          _meta: viewOf(view)._meta,
        });
    for (const { app } of apps)
      for (const { answers } of this.examplesOf(app))
        for (const name of Object.keys(answers ?? {}))
          if (!tools.has(name))
            tools.set(name, {
              name,
              description: `Used by the view "${app.title}". Returns sample data and changes nothing.`,
              inputSchema: { type: "object" },
              annotations: { readOnlyHint: true, openWorldHint: false },
              _meta: { ui: { visibility: ["app"] } },
            });
    return [...tools.values()];
  }

  private call({ name, arguments: given }: Values, caller: string) {
    const tool = String(name);
    const args = (given ?? {}) as Values;
    const apps = this.apps();
    const app =
      apps.find((a) => a.tool === tool) ??
      apps.find((a) =>
        this.examplesOf(a).some((e) => Object.hasOwn(e.answers ?? {}, tool)),
      );
    if (!app) throw new Refused(-32602, `Unknown tool: ${tool}`);
    if (app.tool === tool) this.onCall(app.name, caller);
    const examples = this.examplesOf(app);
    const current =
      examples.find(
        (e) => app.tool === tool || Object.hasOwn(e.answers ?? {}, tool),
      ) ?? {};
    return answerTo(
      {
        tool: app.tool,
        examples: Object.fromEntries(examples.map((e, i) => [`#${i}`, e])),
      },
      current,
      "normal",
      tool,
      args,
    );
  }

  private async read({ uri }: Values) {
    const name = OLD_VIEW.exec(String(uri))?.[1];
    const app = this.current().apps.find((a) => a.name === name);
    if (!app) throw new Refused(-32002, `Unknown resource: ${String(uri)}`);
    const view = await app.build().catch((error: unknown) => {
      throw new Refused(-32603, explain(error));
    });
    const { contents } = await viewOf(view).read();
    return { contents: contents.map((part) => ({ ...part, uri })) };
  }

  private async result(
    method: string,
    params: Values,
    caller: string,
  ): Promise<unknown> {
    switch (method) {
      case "initialize": {
        const wanted = String(params.protocolVersion);
        return {
          protocolVersion: VERSIONS.includes(wanted) ? wanted : VERSIONS[0],
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: SERVER_NAME, version: "1.0.0" },
        };
      }
      case HELLO:
        return `${this.edition()} ${this.times}`;
      case "ping":
        return {};
      case "tools/list":
        return { tools: await this.tools() };
      case "tools/call":
        return this.call(params, caller);
      case "resources/list":
        return {
          resources: (await builtFrom(this.current().apps)).map(
            ({ view }) => viewOf(view).resource,
          ),
        };
      case "resources/templates/list":
        return { resourceTemplates: [] };
      case "resources/read":
        return this.read(params);
      default:
        throw new Refused(-32601, `Unknown method: ${method}`);
    }
  }

  async answer(
    { id, method, params }: Request,
    caller: string,
  ): Promise<Answer> {
    if (id === undefined || !method) return { status: 202 };
    try {
      const result = await this.result(method, params ?? {}, caller);
      return { status: 200, body: { jsonrpc: "2.0", id, result } };
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      const { code, message } = error;
      return {
        status: 200,
        body: { jsonrpc: "2.0", id, error: { code, message } },
      };
    }
  }
}

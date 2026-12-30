import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { attachView } from "mountan/server";
import { z } from "zod";
import failedRequests from "./mcp-apps/dist/failed-requests.js";
import reviewChanges from "./mcp-apps/dist/review-changes.js";
import sprintBoard from "./mcp-apps/dist/sprint-board.js";
import teamUsage from "./mcp-apps/dist/team-usage.js";

const team = {
  limit: 800,
  members: [
    { name: "Ada", calls: 1240 },
    { name: "Lin", calls: 610 },
    { name: "Sol", calls: 340 },
  ],
};
const issues = [
  { id: "A-12", title: "Export invoices", points: 5, lane: "now" },
  { id: "A-15", title: "Fix login loop", points: 3, lane: "now" },
  { id: "A-17", title: "Team roles", points: 5, lane: "now" },
  { id: "A-20", title: "Audit log", points: 3, lane: "later" },
];
let changes = [
  { id: "cta", title: "Main button", before: "Submit", after: "Sign up" },
  { id: "leave", title: "Leave team", before: "OK", after: "Leave this team" },
];

const answer = (data: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
  structuredContent: data,
});

const server = new McpServer({ name: "mountan-examples", version: "1.0.0" });

server.registerTool(
  "get_team_usage",
  {
    ...attachView(server, teamUsage),
    description: "Show how much each member of a team uses, and its limit",
    inputSchema: z.object({ team: z.string() }),
  },
  async ({ team: name }) => answer({ team: name, ...team }),
);

server.registerTool(
  "set_team_limit",
  {
    description: "Set the limit per member of a team",
    inputSchema: z.object({ team: z.string(), limit: z.number().min(0) }),
  },
  async ({ limit }) => {
    team.limit = limit;
    return answer({ limit });
  },
);

server.registerTool(
  "get_failed_requests",
  {
    ...attachView(server, failedRequests),
    description: "Show how many API requests failed over time",
    inputSchema: z.object({ range: z.enum(["6h", "7d"]).default("6h") }),
  },
  async ({ range }) => {
    const step = (range === "6h" ? 0.5 : 12) * 3_600_000;
    const failed = [6, 8, 7, 11, 640, 910, 120, 14, 9, 12, 8, 10];
    return answer({
      points: failed.map((count, index) => ({
        time: new Date(
          Date.now() - (failed.length - 1 - index) * step,
        ).toISOString(),
        failed: count,
      })),
    });
  },
);

server.registerTool(
  "get_sprint",
  {
    ...attachView(server, sprintBoard),
    description: "Show the sprint, to move work in or out of it",
    inputSchema: z.object({}),
  },
  async () => answer({ capacity: 10, issues }),
);

server.registerTool(
  "plan_sprint",
  {
    description: "Set which issues are in this sprint",
    inputSchema: z.object({ now: z.array(z.string()) }),
  },
  async ({ now }) => {
    for (const issue of issues)
      issue.lane = now.includes(issue.id) ? "now" : "later";
    return answer({ saved: true });
  },
);

server.registerTool(
  "get_changes",
  {
    ...attachView(server, reviewChanges),
    description: "Show the changes that wait for a review",
    inputSchema: z.object({}),
  },
  async () => answer({ changes }),
);

server.registerTool(
  "publish_changes",
  {
    description: "Publish the accepted changes and drop the others",
    inputSchema: z.object({ ids: z.array(z.string()) }),
  },
  async ({ ids }) => {
    changes = [];
    return answer({ published: ids.length });
  },
);

await server.connect(new StdioServerTransport());

# Examples

An MCP server with four tools that have a view. The data is made up and lives in memory.

| App                   | What people do in it                            |
| --------------------- | ----------------------------------------------- |
| `team-usage.tsx`      | See who is over the limit, and change the limit |
| `failed-requests.tsx` | Look at a spike, and ask the agent about it     |
| `sprint-board.tsx`    | Move work until it fits the sprint              |
| `review-changes.tsx`  | Accept or reject each change, then publish once |

Look at them in the preview:

```sh
pnpm dev
```

`pnpm example` builds the views and starts the server on stdio. To try it in an AI tool that runs local MCP servers, build once with `pnpm build && node dist/cli.js build --dir examples/mcp-apps`, then add this command to the tool, with the full path of this repository:

```sh
npx tsx /path/to/mountan/examples/server.ts
```

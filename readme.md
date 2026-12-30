# Mountan

Give the tools of your MCP server a view. You write it in React, with your own components. It opens inside ChatGPT, Claude, Codex, VS Code and other AI tools that show MCP Apps.

Mountan bundles the view, previews it without an AI tool, and attaches it to your server. Your server, sign-in and hosting stay yours.

```sh
npm install -D mountan
npx mountan dev
```

The first time, Claude Code or Codex can read your product, suggest apps and build the one you pick, or you start from an example. After that it opens a preview that updates when you save.

Needs Node.js 22.13 and React 18, or newer.

## Write a view

One file in `mcp-apps/` is one app:

```tsx
import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";

export const app = defineApp({
  title: "Team members",
  tool: "get_team",
  examples: {
    "Two members": { data: { members: [{ name: "Ada" }, { name: "Lin" }] } },
  },
});

function Members() {
  const { data } = useSession<{ members: { name: string }[] }>();
  return data.members.map(({ name }) => <p key={name}>{name}</p>);
}

export default function TeamMembers() {
  return (
    <App>
      <Title />
      <Members />
    </App>
  );
}
```

## Attach it to your server

`npx mountan build` writes each app to `mcp-apps/dist/`. Import it where you register the tool:

```ts
import { attachView } from "mountan/server";
import teamMembers from "./mcp-apps/dist/team-members.js";

server.registerTool(
  "get_team",
  { ...attachView(server, teamMembers), description, inputSchema },
  handler,
);
```

The server imports `mountan/server` while it runs, so move Mountan to `dependencies`, unless your build bundles it into the server:

```sh
npm install --save-prod mountan
```

## Commands

| Command               | What it does                                                       |
| --------------------- | ------------------------------------------------------------------ |
| `mountan dev`         | Preview your apps, or help you make the first one                  |
| `mountan dev --check` | Check every app for layout, contrast and crashes, without a window |
| `mountan build`       | Write the views for your server                                    |
| `mountan --help`      | List everything else                                               |

The documentation is at [mountan.dev/docs](https://mountan.dev/docs). The package also has `PROMPT.md` and `guide/`, which tell a coding agent how to choose and build an app.

## License

[MIT](LICENSE). The licenses of the code and fonts inside the package are in `dist/THIRD_PARTY_NOTICES.txt`.

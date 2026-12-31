<p>
  <a href="https://mountan.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://mountan.dev/docs/readme/banner-dark.png" />
      <img src="https://mountan.dev/docs/readme/banner-light.png" alt="Mountan. Put your product inside the AI chat. A question about an API is answered with a traffic chart in the chat." width="100%" />
    </picture>
  </a>
</p>

[Website](https://mountan.dev) · [Docs](https://mountan.dev/docs) · [npm](https://www.npmjs.com/package/mountan) · [X](https://x.com/kaishan_ding)

Mountan shows your React components inside ChatGPT, Claude and other AI chats. When the AI calls a tool on your MCP server, people get a chart, a form or a board they can use right there, not only text. The standard behind this is called MCP Apps.

You write the component. Mountan previews it on your computer, bundles it and connects it to the tool. It hosts nothing, so your server and sign-in stay as they are.

<p>
  <a href="https://mountan.dev/docs/client-compatibility">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://mountan.dev/docs/readme/tools-dark.png" />
      <img src="https://mountan.dev/docs/readme/tools-light.png" alt="Opens in ChatGPT, Claude, Codex, VS Code, T3 Code, Grok Build, Microsoft 365 and Orca" width="100%" />
    </picture>
  </a>
</p>

Some of them show apps only in certain versions. See [what each AI tool shows](https://mountan.dev/docs/client-compatibility).

## Get started

```sh
npm install -D mountan
npx mountan dev
```

The first time, Claude Code or Codex can read your product, suggest apps and build the one you pick, or you start from an example. After that it opens a preview that updates when you save.

<p>
  <a href="https://mountan.dev/docs/preview">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://mountan.dev/docs/readme/preview-dark.png" />
      <img src="https://mountan.dev/docs/readme/preview-light.png" alt="The local preview: the list of apps on the left, and the Team usage app with one member over the limit" width="100%" />
    </picture>
  </a>
</p>

Needs Node.js 22.13 and React 18, or newer.

## Write an app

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
| `mountan build`       | Bundle the apps for your server                                    |
| `mountan --help`      | List everything else                                               |

The documentation is at [mountan.dev/docs](https://mountan.dev/docs). The package also has `PROMPT.md` and `guide/`, which tell a coding agent how to choose and build an app.

## License

[MIT](LICENSE). The licenses of the code and fonts inside the package are in `dist/THIRD_PARTY_NOTICES.txt`.

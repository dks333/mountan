---
title: How to build a view for an MCP tool
sidebarTitle: Build a view
description: Write a React component that shows the result of your MCP tool, lets people change something, and tells the agent what they did.
---

An app is one file in `mcp-apps/`. It names a tool of your MCP server, and exports the React component that draws the tool's result.

## Write the app

```tsx title="mcp-apps/team-members.tsx"
import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";

export const app = defineApp({
  title: "Team members",
  tool: "get_team",
  examples: {
    "Two members": {
      prompt: "Who is in the design team?",
      args: { team: "design" },
      data: { members: [{ name: "Ada" }, { name: "Lin" }] },
    },
  },
});

type Team = { members: { name: string }[] };

function Members() {
  const { data } = useSession<Team>();
  return (
    <ul>
      {data.members.map(({ name }) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}

export default function TeamMembers() {
  return (
    <App>
      <Title />
      <Members />
      <Message />
    </App>
  );
}
```

- `tool` is the exact name of the tool on your server.
- `data` is what that tool returns as `structuredContent`.
- `examples` holds sample data for the preview. It does not go into the view.

Call `useSession` in a component inside `App`, because `App` waits for the data.

<Note>
  The first example also shapes the gray skeleton that people see while the tool runs. Mountan replaces its words and redraws its numbers. Set `skeleton: false` to leave it out.
</Note>

## Use your own components

Import them like anywhere else in your code. Mountan bundles React, your components and your styles into one file. CSS, CSS modules, Tailwind 4 and Sass work when your project has them installed.

The view runs on its own page inside the AI tool. Components that need your router, your login or your global state do not work there. Use the plain ones underneath.

Libraries that draw charts, editors, maps or 3D work too. Fonts, images, WebAssembly and web workers become part of the file, so they need no outside domain. To add a file of your own, import it, or write `new URL("./file.png", import.meta.url)`. The endings `?raw`, `?url` and `?worker` also work.

Give the view a height in pixels, not `100vh`. The AI tool makes its frame as tall as the view, so a view as tall as the frame keeps growing.

In dark mode, `<html>` has the class `dark` and `data-theme="dark"`.

## Let people change something

`view.callTool` calls another tool of your server and returns its `structuredContent`:

```tsx title="mcp-apps/team-members.tsx"
function Remove({ name }: { name: string }) {
  const { view } = useSession();

  const remove = async () => {
    await view.callTool("remove_member", { name });
    await view.reload();
    await view.tellAgent(`The user removed ${name}`);
  };

  return (
    <button type="button" onClick={() => void remove()}>
      Remove {name}
    </button>
  );
}
```

- `view.reload(args)` calls the app's own tool again, with the arguments you change.
- `view.tellAgent(text)` tells the agent what happened, without a new message in the chat.
- `view.askAgent(text)` sends a message for the user. Show its button only when `view.canAsk` is true.

To try this in the preview, give the example an answer for the other tool:

```tsx title="mcp-apps/team-members.tsx"
answers: { remove_member: { removed: true } },
```

## Organize the files

`.tsx`, `.jsx`, `.ts` and `.js` files work. The file name is the name of the app. You can group apps in folders, and put shared parts in any subfolder. A file in a subfolder that does not export `app` is not an app.

In a monorepo, `mcp-apps` can be a package of its own, such as `packages/mcp-apps`. Mountan finds it from the root.

## Next steps

- [Attach the view to your server](/own-server).
- [Look up every field and function](/reference).

---
title: How to attach a view to your MCP server
sidebarTitle: Attach it to your server
description: Bundle the view and import it where you register the tool. Works with the official TypeScript SDK, and with servers in other languages.
---

Your server sends the view and the data itself. Mountan writes a file, and your server imports it.

## Attach the view

<Steps>
  <Step title="Install Mountan for your server">
    Your server imports `mountan/server` while it runs, so Mountan has to be in `dependencies` of the server's `package.json`. This command also moves it there from `devDependencies`:

    ```sh inline
    npm install --save-prod mountan
    ```

    Without this, the server stops with `ERR_MODULE_NOT_FOUND` after an install that skips development packages, such as `npm ci --omit=dev`. If your build bundles `mountan/server` into your server, `devDependencies` is enough.

  </Step>
  <Step title="Bundle the view">
    `mountan dev` writes each app to `mcp-apps/dist/` when you save. Run this command before you build or start your server, because `dist` is usually not in Git:

    ```sh inline
    npx mountan build
    ```

  </Step>
  <Step title="Import it on the server">
    Give the view to `attachView` where you register the tool. This works with the official TypeScript SDK, in TypeScript and in JavaScript.

    ```ts title="server.ts"
    import { attachView } from "mountan/server";
    import teamMembers from "./mcp-apps/dist/team-members.js";

    server.registerTool(
      "get_team",
      {
        ...attachView(server, teamMembers),
        description: "Show who is in a team",
        inputSchema: z.object({ team: z.string() }),
      },
      async ({ team }) => {
        const members = await membersOf(team);
        return {
          content: [{ type: "text", text: JSON.stringify(members) }],
          structuredContent: { members },
        };
      },
    );
    ```

  </Step>
</Steps>

`structuredContent` goes to the view. Keep the text in `content` too, for AI tools that do not show views.

<Note>
  Import the file from `dist`, not the `.tsx` file. The view runs in the AI tool, so your server needs the bundle and not the component. If you compile with `tsc`, check that the import path is also right from the compiled file, because `tsc` does not copy the bundle.
</Note>

## Use another language

The default export of each file in `dist` is the HTML of the view. Your server does not import Mountan here, so `npm install -D mountan` is enough.

<Steps>
  <Step title="Serve the view">
    Write that HTML to a file in your build, and serve it as a resource with the type `text/html;profile=mcp-app`.
  </Step>
  <Step title="Point the tool at it">
    Put the address of the resource, such as `ui://team/members-1.html`, in the tool's `_meta.ui.resourceUri`.
  </Step>
  <Step title="Change the address with the file">
    Use a new address when the file changes, because some AI tools keep old copies. `attachView` does this for you.
  </Step>
</Steps>

## Keep your own checks

Sign-in and permissions stay in your MCP server. A call from the view reaches your server like every other call, with the same user.

<Warning>
  The agent can call the same tools without the view. Keep your own confirmation for anything that must not happen by itself.
</Warning>

## Next steps

- [Preview and check the view](/preview).
- [See which AI tools show views](/client-compatibility).

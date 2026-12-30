# Step 2: build

`mountan` below means the command you were given. Without one, use `npx mountan`. The commands are `mountan dev` and `mountan build`.

1. **Find the tool.** A view shows the result of one tool on the product's own MCP server. Note its exact name, its arguments and what it returns. If it returns only text, it also has to return the same facts as `structuredContent`.
2. **Make the folder.** Apps live in `mcp-apps/`, one `.tsx` or `.jsx` file per app, and the file name is the app's name. With more than a few, group them in subfolders, such as `mcp-apps/billing/`. In a monorepo, make it a workspace package, such as `packages/mcp-apps/`, and list the packages you import in its `package.json`. `mountan dev --example` makes a working app to start from.
3. **Write the app.** It has a definition and a component:

   ```tsx
   import { defineApp } from "mountan";
   import { App, Message, Title, useSession } from "mountan/react";

   export const app = defineApp({
     title: "Team usage",
     tool: "get_team_usage",
     examples: {
       "One member over": {
         prompt: "Why do we keep hitting our limit?",
         args: { team: "design" },
         data: { limit: 800, members: [{ name: "Ada", calls: 1240 }] },
         answers: { set_team_limit: { limit: 1300 } },
       },
     },
   });

   type Usage = { limit: number; members: { name: string; calls: number }[] };

   function Members() {
     const { data } = useSession<Usage>();
     return data.members.map(({ name, calls }) => (
       <p key={name}>
         {name}: {calls}
       </p>
     ));
   }

   export default function TeamUsage() {
     return (
       <App>
         <Title />
         <Members />
         <Message />
       </App>
     );
   }
   ```

   `data` is the tool's `structuredContent`. `answers` holds what other tools return when the view calls them. Use made-up or anonymous data, because these files are committed. Call `useSession` only in components inside `App`, which shows a skeleton until the data is there.

4. **Show the consequence.** A form alone is not worth a view. Show the cost, the risk or who is affected while the user drags. If nobody has given you the formula, ask or leave it out.
5. **Look at it.** Run `mountan dev --check` and fix what it finds. Then run `mountan dev` and open the link. Errors from the browser show up in its terminal output. In the menu above the app, pick "Every state". Then try the tools your users have, light and dark, and narrow. Give the user the link.
6. **Attach it, after you asked.** The server is the product's existing code, so ask before you change it. Put `mountan build` before the server's own build, because `mcp-apps/dist/` is not committed. The server imports `mountan/server` while it runs, so put `mountan` in `dependencies` of the server's own `package.json`: `npm install --save-prod mountan`, or the same with the product's package manager. `devDependencies` is enough only if the build bundles it into the server. Then:

   ```ts
   import { attachView } from "mountan/server";
   import teamUsage from "./mcp-apps/dist/team-usage.js";

   server.registerTool(
     "get_team_usage",
     { ...attachView(server, teamUsage), description, inputSchema },
     handler,
   );
   ```

What the view can do

- `view` comes from `useSession()`. `view.callTool(name, args)` calls another tool of the server, returns its `structuredContent`, and throws when the tool fails. Show that error, and keep what the user entered.
- `view.reload(args)` calls the app's own tool again with changed arguments. `busy` is true while it runs.
- After a change, call `view.tellAgent(text)`, or the agent will not know what the user did.
- `view.askAgent(text)` sends a message for the user, for example about a selected range. Show its button only when `view.canAsk` is true.
- `view.openLink(url)` opens a page. Plain links are blocked in most AI tools.
- Outside domains are blocked until they are in `csp: { connectDomains, resourceDomains }`.

Rules

- No secrets in an app. Everything in it reaches the user.
- The server checks permissions on every call. The agent can call the same tools without the view.
- Ask once more in the view before something goes live or cannot be undone.
- Import the product's own components, styles and formulas instead of rewriting them. CSS modules, Sass and Tailwind work if the product has them installed. Components that need the product's router, login or global state will not work: use the plain ones underneath.
- In dark mode, `<html>` has the class `dark` and `data-theme="dark"`, so existing dark styles work.

How it looks

The product's own design rules win.

- Delete text the user can act without. Show each fact once: a value that has a draggable line in a chart needs no slider below it, and a chart title does not repeat the app's title.
- One label for each control. Use the words the product's users know, not field names from the API.
- Put the number that decides first. An id or a name is not that number. Two or three are enough.
- Name the exact action on the button: "Apply limit", not "Submit". One filled button in a view.
- Plain copy. No slogans, emoji, all caps, numbered sections, or words joined by "·" or "|".
- No cards in cards, colored left borders, gradients, glows or decorative icons. Separate with space first, then a hairline.
- Color only for meaning, and a badge only for an exception.
- Text is 12 px or larger and has a contrast of at least 4.5 to 1, light and dark. A target is at least 24 px high.
- Nested corners share a center: the inner radius is the outer radius minus the gap between them.
- What looks like a control works. No arrow or chevron on something that cannot be pressed.
- An error says what went wrong and what to do next, and keeps what the user entered.
- When a row opens something, the whole row is the button.
- Nothing jumps: keep room for what appears, and do not change the font weight of a selected item.
- Look at it once more and delete what is left over.

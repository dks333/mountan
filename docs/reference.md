---
title: Reference for apps, views and commands
sidebarTitle: Reference
description: Look up every field of defineApp, every component and function of mountan/react, attachView, and the options of the mountan command.
---

## Fields of an app

`defineApp` comes from `mountan`. Export its result as `app`, next to the default export with the component.

<ResponseField name="title" type="string" required>
  The name of the app, for people. `Title` shows it.
</ResponseField>

<ResponseField name="tool" type="string" required>
  The exact name of the tool on your server whose result the view shows.
</ResponseField>

<ResponseField name="examples" type="object">
  Sample data for the preview, by name.

  <Expandable title="Fields of an example">
    <ResponseField name="data" type="object">
      What the tool returns as `structuredContent`.
    </ResponseField>
    <ResponseField name="args" type="object">
      The arguments that the agent gives to the tool.
    </ResponseField>
    <ResponseField name="prompt" type="string">
      What a user would type.
    </ResponseField>
    <ResponseField name="answers" type="object">
      What the other tools return when the view calls them, by tool name.
    </ResponseField>
  </Expandable>
</ResponseField>

<ResponseField name="csp" type="object">
  The outside domains that the view needs. Without it, the AI tool blocks every request and every file from another domain.

  <Expandable title="Fields of csp">
    <ResponseField name="connectDomains" type="string[]">
      Domains for `fetch` and WebSocket, such as `https://api.example.com`.
    </ResponseField>
    <ResponseField name="resourceDomains" type="string[]">
      Domains for images, fonts, styles and scripts.
    </ResponseField>
  </Expandable>
</ResponseField>

<ResponseField name="skeleton" type="boolean" default="true">
  Draws a gray skeleton from the first example while the tool runs.
</ResponseField>

## Components

These come from `mountan/react`. Each takes the attributes of its element, such as `className`.

| Component | What it does                                                                                                         |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| `App`     | Holds the view. Shows the skeleton while the tool runs, and the error when it fails. `loading` replaces the skeleton |
| `Title`   | Shows the title of the app, or its children                                                                          |
| `Message` | Shows why the last `view.reload` failed                                                                              |

## useSession

`useSession<Data>()` works in components inside `App`. It returns:

| Name      | What it is                                   |
| --------- | -------------------------------------------- |
| `data`    | The `structuredContent` of the tool          |
| `args`    | The arguments of the call                    |
| `busy`    | `true` while `view.reload` runs              |
| `message` | Why the last `view.reload` failed, or `null` |
| `theme`   | `light` or `dark`                            |
| `locale`  | The language of the user, such as `en-US`    |
| `view`    | The functions below                          |

## Functions of view

| Function                    | What it does                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `view.reload(args)`         | Calls the app's tool again. The arguments you leave out stay the same                             |
| `view.callTool(name, args)` | Calls another tool of your server and returns its `structuredContent`. Throws when the tool fails |
| `view.tellAgent(text)`      | Tells the agent something without a message in the chat                                           |
| `view.askAgent(text)`       | Sends a message for the user                                                                      |
| `view.canAsk`               | Whether the AI tool accepts messages from a view                                                  |
| `view.openLink(url)`        | Opens a page in the browser                                                                       |

`tellAgent`, `askAgent` and `openLink` return `false` when the AI tool does not allow it.

## attachView

`attachView(server, view)` comes from `mountan/server`. It registers the view on your server and returns the `_meta` that links your tool to it. Spread the result into the config of the tool. Your server needs Mountan [in `dependencies`](/own-server#attach-the-view), unless you bundle it.

## Commands

| Command         | What it does                                                                  |
| --------------- | ----------------------------------------------------------------------------- |
| `mountan dev`   | Previews your apps, or helps you make the first one                           |
| `mountan build` | Writes each app to `mcp-apps/dist/`, for [your server](/own-server) to import |

Options for `mountan dev`, all optional:

| Option           | What it does                                                     |
| ---------------- | ---------------------------------------------------------------- |
| `--check`        | Checks every app in every state and stops. Needs Chrome          |
| `--claude`       | Lets Claude Code read your product, suggest apps and build one   |
| `--codex`        | The same with Codex                                              |
| `--prompt`       | Prints the prompt for any other coding agent                     |
| `--example`      | Starts from an example without asking                            |
| `--dir <folder>` | Uses another folder for the apps. Works with `mountan build` too |
| `--port <n>`     | Sets the port of the preview. The default is 4311                |
| `--no-open`      | Does not open the browser                                        |

`CHROME_PATH` sets the location of Chrome, when `--check` does not find it.

---
title: How to preview and check your MCP Apps
sidebarTitle: Preview and check
description: See each app in ChatGPT, Claude, VS Code and other AI tools without opening them. Test loading, errors, light and dark, and fix what the checks find.
---

`mountan dev` shows your apps as people will see them, and updates when you save. The app you see stays on screen until the new version is ready, and your unsaved data, zoom and width stay as they were. It uses the sample data in each app, so it needs no server and no AI tool.

```sh inline
npx mountan dev
```

The card on the left lists your apps, by folder. The open app is in the middle. The line above it says what you see, such as "Team usage with One member over in ChatGPT", and you change the data and the AI tool there. Press "Data" for the sample data, what the app does, and what the checks found.

## Change the sample data

"Data" in the panel shows the example that is open: what your tool gets, what it returns, and what the other tools return when the app calls them. Change a value, and the app updates. Lists of simple objects are tables: click a cell and type, move with Tab, Enter and the arrow keys, or paste cells from a spreadsheet. Press "Add input" to give your tool another input, or "Add field" for the result. For anything else, switch to JSON, which marks a mistake at its place. You can also paste a whole result from your MCP server there.

A change stays in the preview until you press "Save", which writes it to `examples` in the app's file and changes nothing else there. "Undo" puts back what the file has.

If code in the file makes the data, or if it has comments, "Save" would replace them. The panel then offers "Copy" instead. To add another example, write it in `examples`. Pick between examples in the menu above the app.

You can also edit `examples` in your editor, or ask your coding agent to. The preview updates when you save.

## Test what can go wrong

The same menu shows the app in states that are hard to get from a real server:

- Loading
- No data
- A tool that fails

Pick "Every state" to see every state side by side.

## Preview the app in an AI tool

Pick a tool in the line above the app, and light or dark next to the logo. You can pick ChatGPT, Codex, Claude, T3 Code, Grok Build, VS Code, Microsoft 365 Copilot or Antigravity. To change the width, drag either edge of the app. It stops at 360 px, the width of a phone.

Pick "Every tool" to see all of them side by side. Point at the tool to read which limits and colors come from its documentation, and which are approximate.

## Send a test message to a real AI tool

Press "Send to" on the left to open the app in an AI tool on your computer. It follows the tool you preview the app in. The arrow beside it changes the message or the tool. The first message to a tool waits until you press "Send", because it adds the preview to that tool. The tool calls your app and shows it in the chat, with the sample data that is open in the preview. You need no MCP server and no deployment. The message uses your own account in that tool.

| Tool                 | What happens after you press "Send"             | The first time                                                  |
| -------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| VS Code              | The message is sent                             | Trust the server if VS Code asks                                |
| Codex                | The message is in the input box. Press Enter    | Nothing                                                         |
| Claude               | The message is in the input box. Press Enter    | Press "Install" in Claude. The chat then opens by itself        |
| Grok Build           | The message is in the input box. Confirm it     | Press "Install" in Grok Build. The message then opens by itself |
| Antigravity, T3 Code | The message is copied. Paste it into a new chat | Nothing                                                         |

When the tool calls your app, the preview says so.

The preview adds a server called `mountan-preview` to the tool's settings. It runs only on your computer, only while `mountan dev` runs, and only returns sample data. "Disconnect" removes it again. In VS Code, remove it in its own settings, and in Claude under Settings, Extensions. On Linux, quit Claude and open it again instead of pressing "Install".

ChatGPT on the web and Microsoft 365 Copilot cannot reach your computer. To test there, [attach the view to your server](/own-server) and give the server a public address.

## Follow what the app does

Use the app, and "Activity" in the panel lists each step in order:

- The tools it calls, with their input and result
- What it tells the agent
- What crashed, or what an AI tool would block

The first line is the call that opened the app, with about how many tokens its result costs the agent.

The preview never calls your server. When the view calls another tool, the preview answers with `answers` from the example. When the view calls its own tool again, the preview answers with the example that has the same arguments.

To open the app again from the start, press "Start again" under "Activity".

## Fix what the checks find

The preview checks the open app in seven situations. It finds text that overflows or is hard to read, controls without a name, crashes, and content that an AI tool would block. It also warns you about views over 4 MB, with their largest packages, and about WebAssembly, which not every AI tool has to allow.

They are under "Problems" in the panel, and each one links to the situation where it appears. The list on the left shows the number of problems next to each app.

To check every app at once, for example in CI, run this command. It needs Chrome, and it fails when it finds an error.

```sh inline
npx mountan dev --check
```

If the command does not find Chrome, set `CHROME_PATH` to the location of the browser.

## Move around the canvas

| To do this      | Use                                                                  |
| --------------- | -------------------------------------------------------------------- |
| Move            | Scroll, or hold Space and drag                                       |
| Zoom            | Pinch, scroll with Cmd or Ctrl, or press Cmd or Ctrl with `+` or `-` |
| Go back to 100% | Cmd or Ctrl with `0`                                                 |
| Show everything | Shift with `1`                                                       |

## Work with folders and files

The tree shows the folders of your `mcp-apps` code. Add, move or rename a folder or a file there, and the tree updates.

The terminal prints errors from the browser, so your coding agent can read them.

## Next steps

- [Attach the view to your server](/own-server).
- [See what each AI tool limits](/client-compatibility).

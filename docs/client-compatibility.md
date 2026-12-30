---
title: Which AI tools support MCP Apps
sidebarTitle: Supported AI tools
description: See which AI tools show MCP Apps, including ChatGPT, Claude, Codex and VS Code, and what each one limits.
---

Most AI tools can show the view of an MCP App. A tool that cannot, such as Claude Code, gets the text that your tool returns.

## Supported AI tools

| Tool                                                                                                                   | Views | What to know                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------- |
| [ChatGPT](https://chatgpt.com/), web and desktop                                                                       | Yes   | Private data and changes need sign-in, because it cannot send a shared key                                |
| [Claude](https://claude.com/product/overview) and [Cowork](https://claude.com/product/cowork), web, desktop and mobile | Yes   | Results above about 150,000 characters do not reach the view                                              |
| [Codex](https://openai.com/codex/) desktop                                                                             | Yes   | The terminal gets text                                                                                    |
| [Claude Code](https://claude.com/product/claude-code)                                                                  | No    | Text only. Inside T3 Code, its threads do show views                                                      |
| [T3 Code](https://t3.codes)                                                                                            | Yes   | Codex and Claude threads. Cuts views off at 2,000 px                                                      |
| [Grok Build](https://grok.com/product/build)                                                                           | Yes   | Called Cursor until 30 November 2026. In the editor window. The new Agents Window does not show views yet |
| [VS Code](https://code.visualstudio.com/docs/copilot/overview), Copilot Chat                                           | Yes   | Inline only. A message from the view waits in the input box until the user sends it                       |
| [Microsoft 365 Copilot](https://www.microsoft.com/microsoft-365-copilot)                                               | Yes   | Up to 640 px tall. Drops results above 64 KB. The agent does not learn what the user does in the view     |
| [Orca](https://orca.dev), Chat UI                                                                                      | Yes   | With Claude and Codex. The terminal gets text                                                             |
| [Goose](https://goose-docs.ai/)                                                                                        | Yes   | Listed in the official client table                                                                       |
| [Antigravity](https://antigravity.google/) app                                                                         | Yes   | Up to 800 px tall. Its CLI and IDE get text                                                               |

"Yes" means that the project says it shows views, in its documentation, source or issue tracker on 27 December 2026, and for Orca on 29 December 2026. Test your app in each tool and version you rely on.

## Where Mountan was tested

Views made with version 0.8 opened in these tools on 28 and 29 December 2026:

- ChatGPT on the web
- Claude on the web
- VS Code 1.151.1, Copilot Chat

In Codex desktop, one app was opened, and it worked. The other tools in the table were not tested with Mountan yet.

The [official client table](https://modelcontextprotocol.io/extensions/client-matrix) also lists [Glean](https://www.glean.com) and [Paperclip](https://paperclip.ing), and partial support in [Kiro](https://kiro.dev) and [Cherry Studio](https://cherryai.com).

Other tools that follow the MCP Apps standard should work too, because Mountan apps use only that standard.

## How Mountan handles the differences

- **One standard.** Views use only what the MCP Apps standard defines, so the same file works everywhere.
- **No old copies.** The address of a view changes when its content changes. ChatGPT still keeps the tools from when you added the server, so press "Refresh tools" there after a change.
- **Size limits.** The preview warns you when a sample is larger than the strictest AI tool accepts.
- **Workers and generated files.** VS Code allows web workers, images and media made in the browser only in views that ask for them. Mountan asks when your view, or a library in it, makes them.
- **Missing features.** `view.canAsk` and the return values of `view` tell you what the AI tool allows.

## Next steps

- [Preview your app in each AI tool](/preview).
- [Attach the view to your server](/own-server).

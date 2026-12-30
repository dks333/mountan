# Working in this repository

Mountan is one npm package for building MCP Apps, plus its landing page and docs. Prefer deleting code to adding it, and keep each change small.

## Where things live

| Path                 | What it is                                               | Runs in        |
| -------------------- | -------------------------------------------------------- | -------------- |
| `src/define.ts`      | The `mountan` entry point: `defineApp`                   | Anywhere       |
| `src/view`           | `mountan/react`, used inside a view                      | An app's frame |
| `src/server`         | `mountan/server`, used inside the user's MCP server      | Anywhere       |
| `src/apps`           | Finds, validates and bundles the files in `mcp-apps/`    | Node.js        |
| `src/cli`            | The commands, the preview's server and the AI tool setup | Node.js        |
| `src/preview`        | The preview page                                         | The browser    |
| `landing`            | The website                                              | The browser    |
| `docs`               | The documentation                                        | Mintlify       |
| `guide`, `PROMPT.md` | Instructions for a user's coding agent, in the package   |                |
| `examples`           | Sample apps, used by the tests and the preview           |                |

- `src/view`, `src/server` and `src/define.ts` import nothing from `src/cli` or `src/preview`.
- The browser code takes only types from `src/apps` and `src/cli`.
- `landing/ui` and `src/preview/ui` are separate on purpose: they look different. They share only `cn` and the logos.
- Keep a helper next to its only user. Move it when a second one needs it.

## TypeScript

- Parse data from outside (requests, files, tool output) with a Zod schema next to the ones in `src/apps/schema.ts` or `src/cli/schemas.ts`, never with a cast. Derive its type with `z.infer`.
- Declare a type once and import it with `import { type … }`. No `any` for new code, no double casts and no disabled lint rules.
- The exports in `package.json`, the command line options and the files that `mountan build` writes are public. Do not change them by accident.
- `esbuild` is the only runtime dependency. Everything else is bundled into `dist`.

## Styling

- Read the tokens before you style: `src/preview/preview.css` for the preview, `landing/tokens.css` and `landing/landing.css` for the website.
- Use the semantic colors (`bg-background`, `text-muted-foreground`, `border`), never a hex value or a `dark:` pair in a class.
- Use the scale (`size-4.5`, `text-sm`, `duration-420`). The text sizes are our own: `text-sm` is 13 px and `text-base` is 14 px. Arbitrary values are for one-off layout measures.
- Join classes with `cn` only when they are conditional or can be overridden. Use `cva` only for real variants.
- Build controls on the Base UI components in `ui/`. No native select, and no second button.

## Security of the preview

Views run code that we do not control. These rules keep them, and other websites, away from the user's computer:

- The server listens on `127.0.0.1` and refuses any other `Host`.
- A view runs on the other local hostname from the page, and the page's policy allows frames from there only.
- Every answer of the server has a content security policy, so a frame that a view moves there can do nothing.
- Requests that change something need JSON and the page's own `Origin`.
- Text from a view is cut and cleaned before it reaches the terminal or a file.
- Keep the policies in `src/cli/server.ts`, `src/apps/page.ts` and `landing/public/_headers` as strict as they are.

## Tests

Each module keeps its tests in its own `tests` folder. `*.test.*` runs in Node.js, `*.browser.*` in Chrome. Test what a user or a caller can see.

Run all of these before a push, in this order:

```sh
pnpm install
pnpm format:check
pnpm test
pnpm typecheck
pnpm lint
pnpm test:browser
pnpm test:package
```

- `pnpm test` also builds the examples, which `pnpm typecheck` and `pnpm lint` need in a fresh clone.
- `pnpm test:package` rebuilds `dist`, so run it alone. It fails when the package is larger than 460,000 bytes.
- A new `version` in `package.json` on `main` publishes to npm.
- A push to `main` also updates https://mountan.dev. Cloudflare runs `pnpm landing:check`, and `pnpm landing:deploy` only if every check passes. Do not deploy by hand.

## Writing

- English only, and no comments in code: a clear name or a test says it better.
- No folder names that start with an underscore.
- Follow the Mintlify style guide in the docs: short sentences, present tense, one task per page.

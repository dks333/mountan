---
title: Prompts to build an MCP App with your coding agent
sidebarTitle: Prompts for your agent
description: Copy prompts for Claude Code, Codex or another coding agent. Research which MCP App is worth building, find where it fits in your code, and build a pilot.
---

Your coding agent can read your product, suggest apps and build one. This page has prompts for the steps from research to a working pilot.

## Give your agent the instructions

Run this command in your product's folder, and paste the result into your coding agent:

```sh inline
npx mountan dev --prompt
```

The instructions tell the agent to read your product, suggest one to three apps, and wait for you to pick. For Claude Code or Codex, run `npx mountan dev --claude` or `npx mountan dev --codex` instead. These commands start the agent for you.

Then add one of the prompts below. Replace the names, folders and links with your own.

## Compare a group of companies

<Prompt description="Find the one interaction at each company that is worth an app" actions={["copy", "cursor"]}>
Study the official documentation, public SDKs and current MCP tools of company A, company B and company C. For each one, pick a single interaction that is worth having only because people adjust it repeatedly. List links to the original evidence, what an ordinary tool can already do, the proposed gesture, the data path, the permissions and the facts still to verify. If a similar panel exists, judge whether to reuse it. Finish with the one read-only pilot most worth building. Research only.
</Prompt>

## Find candidates in an industry

<Prompt description="Rank the products of an industry by how much an app would help" actions={["copy", "cursor"]}>
Compare 8 observability products for engineering teams. Prefer products with a public API or an open source interface. Verify the workflow, then judge interaction value and integration difficulty separately. List the public sources, overlapping products, missing information and 2 panel patterns that could be reused. Do not contact these companies.
</Prompt>

## Find where an app fits in a monorepo

<Prompt description="Get the files, permissions and components that an app would use" actions={["copy", "cursor"]}>
Start from the analytics page in apps/web and check the related packages/ui, theme, validators, saved views, API and MCP routes. List paths and line numbers by workflow, and say where tenants and permissions are checked. Prefer existing components, and include one counterexample where an ordinary tool is enough. Give advice only, and do not change code.
</Prompt>

## Build a working pilot

<Prompt description="Let the agent build a read-only app and check it in the preview" actions={["copy", "cursor"]}>
Look at this product and build the highest-ranked read-only MCP App. Put it in the workspace's mcp-apps folder and reuse existing components, themes and schemas. Keep the product's current entry points. Use synthetic data, and cover the normal case, no data, long text, errors, a narrow screen, dark mode and a host that cannot share. Start mountan dev, show one adjustment and one share, confirm that the preview updates after a change, and report which flows you actually verified. Do not deploy anything or change production.
</Prompt>

## Build a prototype from public pages

<Prompt description="Build a simulation without an account at the product" actions={["copy", "cursor"]}>
Use a public documentation page as the reference: PASTE A LINK HERE. Study the decision behind a staged rollout and build an original simulation panel in this project. Assume 12,000 requests a minute, at most 80,000 requests before full rollout, and full rollout within 30 minutes. Dragging a stage's share or duration must update the outcome, and estimates must be labelled as such. No account with that product is needed. Start a local preview and give acceptance steps that others can repeat.
</Prompt>

## Next steps

- [Build a view by hand](/apps).
- [Attach it to your server](/own-server).

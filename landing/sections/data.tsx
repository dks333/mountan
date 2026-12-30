import type { ReactNode } from "react";
import { app } from "../apps/find.js";
import { LiveApp } from "../apps/live-app.js";
import { Card, Feature } from "../parts/feature.js";

function Window({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={className}>
      <p className="flex h-12 items-center border-b px-4 font-medium">
        {title}
      </p>
      {children}
    </Card>
  );
}

export function Data() {
  return (
    <Feature
      id="how"
      title={["Show people", "the data itself"]}
      lead="People read it themselves."
      text="A plain MCP tool hands text to the AI, which retells it. An app shows the chart, and people ask about a part."
      stage={
        <div className="grid gap-3 tab:grid-cols-2">
          <Window title="What happened to the API this morning?">
            <LiveApp app={app("traffic")} title="Traffic next to a question" />
          </Window>
          <Window
            title="Why does design keep hitting its limit?"
            className="max-tab:hidden"
          >
            <LiveApp app={app("team-usage")} />
          </Window>
        </div>
      }
      columns={[
        {
          title: "Ask about one spike only",
          text: "Select a range in the chart. The agent gets exactly that range, so its answer is about the part you see.",
          link: { href: "/docs/apps", name: "Build an app" },
        },
        {
          title: "Keep the charts you have",
          text: "The chart from your dashboard can be the chart in the chat. Import the component and give it the data of your tool.",
          link: {
            href: "/docs/apps#use-your-own-components",
            name: "Use your components",
          },
        },
        {
          title: "Use text where it is enough",
          text: "One number or a yes needs no app. Keep the plain tool for that, and add a view where people compare.",
          link: { href: "/docs/own-server", name: "Add a view" },
        },
      ]}
    />
  );
}

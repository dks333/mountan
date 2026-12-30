import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { useState } from "react";
import { BarList, BarListReference, BarListThreshold } from "../ui/bar-list.js";
import { Save } from "../ui/parts.js";
import "./theme.css";

export const app = defineApp({
  title: "Team usage",
  tool: "get_team_usage",
  examples: {
    "One member over": {
      prompt: "Why does design keep hitting its limit?",
      args: { team: "design" },
      data: {
        limit: 800,
        members: [
          { name: "Ada", calls: 1240 },
          { name: "Lin", calls: 610 },
          { name: "Sol", calls: 340 },
        ],
      },
      answers: { set_team_limit: { limit: 0 } },
    },
  },
});

type Usage = { limit: number; members: { name: string; calls: number }[] };

function Members() {
  const { data, locale } = useSession<Usage>();
  const [before, setBefore] = useState(data.limit);
  const [limit, setLimit] = useState(before);

  const count = (value: number) => value.toLocaleString(locale);

  if (!data.members.length)
    return (
      <p className="text-muted-foreground">
        Nobody on this team has made a call this month.
      </p>
    );

  return (
    <>
      <h2 className="text-muted-foreground">Calls per member this month</h2>
      <BarList
        label="Calls per member this month"
        items={data.members.map(({ name, calls }) => ({ name, value: calls }))}
        limit={limit}
        include={[before]}
        format={count}
      >
        {limit !== before && (
          <BarListReference
            value={before}
            label={`was ${count(before)}`}
            near={limit}
          />
        )}
        <BarListThreshold
          label="Limit per member"
          value={limit}
          valueText={count(limit)}
          min={50}
          max={2000}
          step={50}
          onValueChange={setLimit}
        />
      </BarList>
      <Save
        label="Set limit"
        changed={limit !== before}
        tool="set_team_limit"
        args={{ limit }}
        told={`The user set the limit per member to ${limit} calls.`}
        onReset={() => {
          setLimit(before);
        }}
        onSaved={() => {
          setBefore(limit);
        }}
      />
    </>
  );
}

export default function TeamUsage() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Members />
    </App>
  );
}

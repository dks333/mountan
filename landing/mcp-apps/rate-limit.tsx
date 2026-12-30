import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { useState } from "react";
import { BarList, BarListReference, BarListThreshold } from "../ui/bar-list.js";
import { Save, Stat } from "../ui/parts.js";
import "./theme.css";

export const app = defineApp({
  title: "Rate limit",
  tool: "get_rate_limit",
  examples: {
    "One noisy client": {
      prompt: "Someone is hammering our API. What limit should we set?",
      args: { suggested: 300 },
      data: {
        limit: 600,
        clients: [
          { client: "scraper-9", rpm: 940 },
          { client: "mobile-app", rpm: 260 },
          { client: "billing", rpm: 210 },
          { client: "web", rpm: 180 },
          { client: "partner-a", rpm: 120 },
          { client: "partner-b", rpm: 90 },
          { client: "cron", rpm: 40 },
        ],
      },
      answers: { set_rate_limit: { limit: 0 } },
    },
  },
});

type Limits = { limit: number; clients: { client: string; rpm: number }[] };

function Limit() {
  const { data, args, locale } = useSession<Limits>();
  const { clients } = data;
  const [before, setBefore] = useState(data.limit);
  const [limit, setLimit] = useState(Number(args.suggested ?? data.limit));
  const changed = limit !== before;

  const count = (value: number) => value.toLocaleString(locale);

  const over = (at: number) =>
    count(clients.filter(({ rpm }) => rpm > at).length);

  const blocked = (at: number) =>
    (
      clients.reduce((sum, { rpm }) => sum + Math.max(0, rpm - at), 0) /
      Math.max(
        1,
        clients.reduce((sum, { rpm }) => sum + rpm, 0),
      )
    ).toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });

  return (
    <>
      <section className="grid gap-3">
        <h2 className="text-muted-foreground">
          Requests per minute, busiest clients
        </h2>
        <BarList
          label="Requests per minute, busiest clients"
          items={clients.map(({ client, rpm }) => ({
            name: client,
            value: rpm,
          }))}
          limit={limit}
          include={[before]}
          format={count}
        >
          {changed && (
            <BarListReference
              value={before}
              label={`was ${count(before)}`}
              near={limit}
            />
          )}
          <BarListThreshold
            label="Limit"
            value={limit}
            valueText={count(limit)}
            min={20}
            max={940}
            step={10}
            onValueChange={setLimit}
          />
        </BarList>
      </section>
      <div className="flex flex-col gap-x-12 gap-y-3 min-[24rem]:flex-row">
        <Stat
          label="Clients over the limit"
          value={over(limit)}
          before={over(before)}
        />
        <Stat
          label="Requests over the limit"
          value={blocked(limit)}
          before={blocked(before)}
        />
      </div>
      <Save
        label="Apply limit"
        changed={changed}
        tool="set_rate_limit"
        args={{ limit }}
        told={`The user set the limit to ${limit} requests per minute.`}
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

export default function RateLimit() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Limit />
    </App>
  );
}

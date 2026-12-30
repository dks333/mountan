import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
import { useState } from "react";
import { Button } from "../ui/button.js";
import { LineChart, type Range } from "../ui/line-chart.js";
import { Stat, Stats } from "../ui/parts.js";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group.js";
import "./theme.css";

const HOUR = 3.6e6;

const points = (hours: number, rows: [requests: number, errors: number][]) =>
  rows.map(([requests, errors], index) => ({
    time: new Date(
      Date.UTC(2026, 0, 12, 10, 30) - (rows.length - 1 - index) * hours * HOUR,
    ).toISOString(),
    requests,
    errors,
  }));

export const app = defineApp({
  title: "Traffic",
  tool: "get_traffic",
  examples: {
    "A short outage": {
      prompt: "What happened to the API this morning?",
      args: { range: "6h" },
      data: {
        points: points(0.5, [
          [1210, 6],
          [1340, 8],
          [1580, 7],
          [1720, 11],
          [1890, 640],
          [1460, 910],
          [1990, 120],
          [2110, 14],
          [2180, 9],
          [2240, 12],
        ]),
      },
    },
    "The whole day": {
      args: { range: "24h" },
      data: {
        points: points(1, [
          [4380, 21],
          [4310, 18],
          [4240, 22],
          [4300, 17],
          [4350, 20],
          [4210, 19],
          [3920, 16],
          [3610, 15],
          [3240, 12],
          [2870, 11],
          [2460, 9],
          [2110, 8],
          [1820, 6],
          [1540, 7],
          [1370, 5],
          [1290, 4],
          [1330, 6],
          [1560, 7],
          [2010, 9],
          [2550, 14],
          [3300, 18],
          [3350, 1550],
          [4100, 134],
          [4420, 21],
        ]),
      },
    },
    "The whole week": {
      args: { range: "7d" },
      data: {
        points: points(24, [
          [66120, 231],
          [68940, 254],
          [70310, 248],
          [69480, 262],
          [48210, 170],
          [46750, 158],
          [72340, 1969],
        ]),
      },
    },
  },
});

type Traffic = { points: { time: string; requests: number; errors: number }[] };

const RANGES = [
  { value: "6h", label: "6 hours" },
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
];

function Chart() {
  const { data, args, view, busy, locale } = useSession<Traffic>();
  const { points: rows } = data;
  const [picked, setPicked] = useState<{
    range: Range;
    rows: Traffic["points"];
  } | null>(null);
  if (rows.length < 2)
    return <p className="text-sm text-muted-foreground">No traffic yet</p>;

  const range = picked?.rows === rows ? picked.range : null;

  const sum = (field: "requests" | "errors", part = rows) =>
    part.reduce((total, row) => total + row[field], 0);

  const describe = ([from, to]: Range) => {
    const part = rows.slice(from, to + 1);
    return `${sum("requests", part).toLocaleString(locale)} requests, ${sum("errors", part).toLocaleString(locale)} errors`;
  };

  return (
    <>
      <ToggleGroup
        aria-label="Range"
        value={String(args.range)}
        disabled={busy}
        onValueChange={(next) => void view.reload({ range: next })}
      >
        {RANGES.map(({ value, label }) => (
          <ToggleGroupItem key={value} value={value}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Stats>
        <Stat label="Requests" value={sum("requests").toLocaleString(locale)} />
        <Stat
          label="Failed"
          value={(sum("errors") / Math.max(1, sum("requests"))).toLocaleString(
            locale,
            { style: "percent", maximumFractionDigits: 1 },
          )}
        />
      </Stats>
      <LineChart
        label="Requests and errors over time"
        times={rows.map(({ time }) => time)}
        series={[
          {
            label: "Requests",
            color: "var(--ui-series-1)",
            values: rows.map(({ requests }) => requests),
          },
          {
            label: "Errors",
            color: "var(--ui-series-2)",
            values: rows.map(({ errors }) => errors),
            filled: true,
          },
        ]}
        range={range}
        onRangeChange={(next) => {
          setPicked(next && { range: next, rows });
        }}
        locale={locale}
      >
        {(time) =>
          range && (
            <>
              <span className="font-medium tabular-nums">{time}</span>
              <span className="text-muted-foreground">{describe(range)}</span>
              <span className="flex gap-1.5">
                {view.canAsk && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void view.askAgent(
                        `What caused this? ${time}: ${describe(range)}.`,
                      )
                    }
                  >
                    Ask about this range
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPicked(null);
                  }}
                >
                  Clear
                </Button>
              </span>
            </>
          )
        }
      </LineChart>
    </>
  );
}

export default function TrafficApp() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Chart />
      <Message className="text-destructive" />
    </App>
  );
}

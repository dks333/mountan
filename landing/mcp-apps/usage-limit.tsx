import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { useState } from "react";
import { Save, Stat, Stats } from "../ui/parts.js";
import { Slider } from "../ui/slider.js";
import "./theme.css";

export const app = defineApp({
  title: "Usage limit",
  tool: "get_usage_limit",
  examples: {
    "Typical team": {
      prompt: "We hit our usage limit again. Can we raise it?",
      data: { limit: 20000, price: 0.002 },
      answers: { set_usage_limit: { limit: 0 } },
    },
  },
});

function Limit() {
  const { data, locale } = useSession<{ limit: number; price: number }>();
  const [before, setBefore] = useState(data.limit);
  const [limit, setLimit] = useState(before);

  const bill = (calls: number) =>
    (calls * data.price).toLocaleString(locale, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });

  const calls = (value: number) => `${value.toLocaleString(locale)} calls`;

  return (
    <>
      <Stats>
        <Stat label="Maximum bill" value={bill(limit)} before={bill(before)} />
      </Stats>
      <div className="grid gap-2">
        <h2 className="font-medium">Monthly limit</h2>
        <div className="flex items-center gap-3">
          <Slider
            value={limit}
            max={100000}
            step={1000}
            mark={limit === before ? undefined : before}
            thumbLabels={["Monthly limit"]}
            valueText={calls}
            onValueChange={setLimit}
          />
          <span className="min-w-24 shrink-0 text-right text-sm font-medium tabular-nums">
            {calls(limit)}
          </span>
        </div>
      </div>
      <Save
        label="Apply limit"
        changed={limit !== before}
        tool="set_usage_limit"
        args={{ limit }}
        told={`The user set the monthly limit to ${calls(limit)}.`}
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

export default function UsageLimit() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Limit />
    </App>
  );
}

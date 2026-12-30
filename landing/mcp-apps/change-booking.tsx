import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { useState } from "react";
import { Save, Stat, Stats } from "../ui/parts.js";
import { Slider } from "../ui/slider.js";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group.js";
import "./theme.css";

export const app = defineApp({
  title: "Change booking",
  tool: "get_booking",
  examples: {
    "Two more people": {
      prompt: "Two friends are joining us, and Saturday is better",
      args: { day: "sat", people: 4 },
      data: { day: "fri", people: 2, price: 45, weekend_fee: 20 },
      answers: { change_booking: { day: "", people: 0 } },
    },
  },
});

type Booking = {
  day: string;
  people: number;
  price: number;
  weekend_fee: number;
};

const DAYS = [
  { value: "fri", label: "Friday" },
  { value: "sat", label: "Saturday" },
  { value: "sun", label: "Sunday" },
];

const nameOf = (day: string) =>
  DAYS.find(({ value }) => value === day)?.label ?? day;

function Change() {
  const { data, args, locale } = useSession<Booking>();
  const wanted = args as Partial<Booking>;
  const [before, setBefore] = useState({ day: data.day, people: data.people });
  const [now, setNow] = useState({
    day: wanted.day ?? data.day,
    people: wanted.people ?? data.people,
  });

  const price = ({ day, people }: typeof now) =>
    (
      people * data.price +
      (day === "sat" ? data.weekend_fee : 0)
    ).toLocaleString(locale, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });

  return (
    <>
      <Stats>
        <Stat label="New price" value={price(now)} before={price(before)} />
      </Stats>
      <div className="grid gap-2">
        <h2 className="font-medium">Day</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ToggleGroup
            aria-label="Day"
            value={now.day}
            onValueChange={(day) => {
              setNow({ ...now, day });
            }}
          >
            {DAYS.map(({ value, label }) => (
              <ToggleGroupItem key={value} value={value}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {now.day !== before.day && (
            <span className="text-sm text-muted-foreground">
              was {nameOf(before.day)}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-2">
        <h2 className="font-medium">People</h2>
        <div className="flex items-center gap-3">
          <Slider
            value={now.people}
            min={1}
            max={8}
            mark={now.people === before.people ? undefined : before.people}
            thumbLabels={["People"]}
            onValueChange={(people) => {
              setNow({ ...now, people });
            }}
          />
          <span className="min-w-14 shrink-0 text-right text-sm font-medium tabular-nums">
            {now.people}
            {now.people !== before.people && (
              <span className="ml-2 font-normal text-muted-foreground">
                was {before.people}
              </span>
            )}
          </span>
        </div>
      </div>
      <Save
        label="Change booking"
        changed={now.day !== before.day || now.people !== before.people}
        tool="change_booking"
        args={now}
        told={`The user moved the booking to ${nameOf(now.day)} for ${now.people} people.`}
        onReset={() => {
          setNow(before);
        }}
        onSaved={() => {
          setBefore(now);
        }}
      />
    </>
  );
}

export default function ChangeBooking() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Change />
    </App>
  );
}

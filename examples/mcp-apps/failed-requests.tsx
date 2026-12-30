import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import "./styles.css";

const day = (hours: number, failed: number[]) =>
  failed.map((count, index) => ({
    time: new Date(
      Date.UTC(2026, 0, 12, 10) - (failed.length - 1 - index) * hours * 3.6e6,
    ).toISOString(),
    failed: count,
  }));

export const app = defineApp({
  title: "Failed requests",
  tool: "get_failed_requests",
  examples: {
    "A short outage": {
      prompt: "What happened to the API this morning?",
      args: { range: "6h" },
      data: {
        points: day(0.5, [6, 8, 7, 11, 640, 910, 120, 14, 9, 12, 8, 10]),
      },
    },
    "The whole week": {
      prompt: "How was the API this week?",
      args: { range: "7d" },
      data: {
        points: day(12, [90, 70, 85, 64, 91, 70, 66, 98, 73, 60, 82, 1700]),
      },
    },
  },
});

type Points = { points: { time: string; failed: number }[] };

const RANGES = [
  { value: "6h", label: "6 hours" },
  { value: "7d", label: "7 days" },
];
const WIDTH = 640;
const HEIGHT = 180;

function Ranges() {
  const { args, view, busy } = useSession();
  return (
    <div className="row" role="group" aria-label="Range">
      {RANGES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={args.range === value}
          disabled={busy}
          onClick={() => void view.reload({ range: value })}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Chart() {
  const { data, view, locale } = useSession<Points>();
  const { points } = data;
  const [picked, setPicked] = useState<string | null>(null);
  if (points.length < 2) return <p className="soft">No requests yet</p>;

  const most = Math.max(...points.map(({ failed }) => failed));
  const top = Math.max(1, most);
  const highest = points.findIndex(({ failed }) => failed === most);
  const kept = points.findIndex(({ time }) => time === picked);
  const at = kept < 0 ? highest : kept;

  const x = (index: number) => (index / (points.length - 1)) * WIDTH;

  const y = (failed: number) => HEIGHT - (failed / top) * (HEIGHT - 12);

  const line = points.map(({ failed }, i) => `${x(i)},${y(failed)}`).join(" ");

  const spell = (index: number) =>
    new Date(points[index].time).toLocaleString(locale, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const { failed, time } = points[at];

  const pick = (index: number) => {
    const last = points.length - 1;
    setPicked(points[Math.min(last, Math.max(0, index))].time);
  };

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientX - box.left) / box.width;
    pick(Math.round(part * (points.length - 1)));
  };

  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    pick(at + by);
  };

  return (
    <>
      <p className="number">
        {failed.toLocaleString(locale)} failed{" "}
        <span className="soft">{spell(at)}</span>
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Time"
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={at}
        aria-valuetext={`${spell(at)}, ${failed} failed`}
        onPointerMove={follow}
        onPointerDown={follow}
        onKeyDown={step}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            display: "block",
            width: "100%",
            height: HEIGHT,
            overflow: "visible",
          }}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
        >
          <path
            d={`M0 ${HEIGHT}H${WIDTH}M${x(at)} 0V${HEIGHT}`}
            stroke="var(--rule)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={line}
            stroke="var(--ink)"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M${x(at)} ${y(failed)}h0`}
            stroke="var(--ink)"
            strokeWidth={9}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className="soft" style={{ display: "flex" }}>
        <span style={{ flex: 1 }}>{spell(0)}</span>
        <span>{spell(points.length - 1)}</span>
      </div>
      {view.canAsk && (
        <div className="row">
          <button
            type="button"
            onClick={() =>
              void view.askAgent(
                `${failed} requests failed at ${time}. Find out what caused it.`,
              )
            }
          >
            Ask what happened here
          </button>
        </div>
      )}
    </>
  );
}

export default function FailedRequests() {
  return (
    <App>
      <Title />
      <Ranges />
      <Chart />
      <Message />
    </App>
  );
}

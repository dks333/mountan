import { defineApp } from "mountan";
import { App, Title, useSession } from "mountan/react";
import { useState } from "react";
import {
  Board,
  BoardItem,
  BoardLane,
  BoardLaneHeader,
  BoardList,
  type BoardOrder,
} from "../ui/board.js";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { Save } from "../ui/parts.js";
import "./theme.css";

export const app = defineApp({
  title: "Sprint board",
  tool: "get_sprint",
  examples: {
    "Too much for one sprint": {
      prompt: "We lost a developer this sprint. What should we move?",
      data: {
        items: [
          { id: "A-12", title: "Export invoices", points: 5, lane: "now" },
          { id: "A-15", title: "Fix login loop", points: 3, lane: "now" },
          { id: "A-17", title: "Team roles", points: 5, lane: "now" },
          { id: "A-20", title: "Audit log", points: 3, lane: "next" },
          { id: "A-21", title: "Dark mode", points: 2, lane: "later" },
        ],
      },
      answers: { plan_sprint: { now: [], next: [], later: [] } },
    },
  },
});

type Item = { id: string; title: string; points: number; lane: string };

const LANES = [
  { id: "now", label: "Now", capacity: 10 },
  { id: "next", label: "Next", capacity: 10 },
  { id: "later", label: "Later", capacity: undefined },
];

function Plan() {
  const { items } = useSession<{ items: Item[] }>().data;
  const [before, setBefore] = useState<BoardOrder>(() =>
    Object.fromEntries(
      LANES.map(({ id }) => [
        id,
        items.filter(({ lane }) => lane === id).map((item) => item.id),
      ]),
    ),
  );
  const [plan, setPlan] = useState(before);

  return (
    <>
      <div className="@container">
        <Board aria-label="Plan" value={plan} onValueChange={setPlan}>
          {(order) =>
            LANES.map(({ id, label, capacity }) => {
              const cards = order[id].flatMap(
                (one) => items.find((item) => item.id === one) ?? [],
              );
              const size = cards.reduce((sum, { points }) => sum + points, 0);
              return (
                <BoardLane key={id} id={id} aria-label={label}>
                  <BoardLaneHeader size={size} capacity={capacity}>
                    <h2 className="font-medium">{label}</h2>
                    <span
                      className={cn(
                        "text-sm text-muted-foreground tabular-nums",
                        capacity && size > capacity && "text-destructive",
                      )}
                    >
                      {capacity ? `${size} / ${capacity}` : size} pts
                    </span>
                  </BoardLaneHeader>
                  <BoardList>
                    {cards.map(({ id: one, title, points }) => (
                      <BoardItem key={one} id={one}>
                        <span className="flex justify-between gap-2">
                          {title}
                          <span className="text-muted-foreground tabular-nums">
                            {points}
                          </span>
                        </span>
                      </BoardItem>
                    ))}
                  </BoardList>
                </BoardLane>
              );
            })
          }
        </Board>
      </div>
      <Save
        label="Save plan"
        changed={JSON.stringify(plan) !== JSON.stringify(before)}
        tool="plan_sprint"
        args={{ ...plan }}
        told={`The user planned this sprint: ${plan.now.join(", ")}.`}
        onReset={() => {
          setPlan(before);
        }}
        onSaved={() => {
          setBefore(plan);
        }}
      />
    </>
  );
}

export default function SprintBoard() {
  return (
    <App className="p-4">
      <Title className="-mb-2 text-lg font-medium" />
      <Plan />
    </App>
  );
}

import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
import { useState } from "react";
import "./styles.css";

export const app = defineApp({
  title: "Sprint board",
  tool: "get_sprint",
  examples: {
    "Too much for one sprint": {
      prompt: "We lost a developer this sprint. What should we move?",
      data: {
        capacity: 10,
        issues: [
          { id: "A-12", title: "Export invoices", points: 5, lane: "now" },
          { id: "A-15", title: "Fix login loop", points: 3, lane: "now" },
          { id: "A-17", title: "Team roles", points: 5, lane: "now" },
          { id: "A-20", title: "Audit log", points: 3, lane: "later" },
        ],
      },
      answers: { plan_sprint: { saved: true } },
    },
  },
});

type Issue = {
  id: string;
  title: string;
  points: number;
  lane: "now" | "later";
};

const LANES = [
  { id: "now", name: "This sprint", other: "later", move: "Later" },
  { id: "later", name: "Later", other: "now", move: "This sprint" },
] as const;

function Board() {
  const { data, view } = useSession<{ capacity: number; issues: Issue[] }>();
  const [issues, setIssues] = useState(data.issues);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);

  const planned = issues
    .filter((issue) => issue.lane === "now")
    .reduce((sum, issue) => sum + issue.points, 0);

  const move = (id: string, lane: Issue["lane"]) => {
    setSaid("");
    setIssues((all) =>
      all.map((issue) => (issue.id === id ? { ...issue, lane } : issue)),
    );
  };

  const save = async () => {
    const now = issues.filter((i) => i.lane === "now").map((i) => i.id);
    setBusy(true);
    try {
      await view.callTool("plan_sprint", { now });
      setSaid("Saved");
      await view.tellAgent(`The user planned this sprint: ${now.join(", ")}`);
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))",
        }}
      >
        {LANES.map((lane) => (
          <section
            key={lane.id}
            style={{
              display: "grid",
              alignContent: "start",
              gap: 8,
              padding: 12,
              borderRadius: 10,
              border: "1px solid var(--rule)",
            }}
            onDragOver={(event) => {
              event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              move(event.dataTransfer.getData("text/plain"), lane.id);
            }}
          >
            <h2 style={{ display: "flex" }}>
              <span style={{ flex: 1 }}>{lane.name}</span>
              {lane.id === "now" && (
                <span
                  className="number"
                  style={{
                    color: planned > data.capacity ? "var(--bad)" : undefined,
                  }}
                >
                  {planned} of {data.capacity} points
                </span>
              )}
            </h2>
            <ul style={{ display: "grid", gap: 6 }}>
              {issues
                .filter((issue) => issue.lane === lane.id)
                .map((issue) => (
                  <li
                    key={issue.id}
                    draggable
                    className="row"
                    style={{
                      padding: "8px 8px 8px 12px",
                      borderRadius: 8,
                      background: "var(--fill)",
                      cursor: "grab",
                    }}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", issue.id);
                    }}
                  >
                    <p style={{ overflowWrap: "anywhere" }}>
                      {issue.title}{" "}
                      <span className="soft number">{issue.points}</span>
                    </p>
                    <button
                      type="button"
                      aria-label={`Move ${issue.title} to ${lane.move}`}
                      onClick={() => {
                        move(issue.id, lane.other);
                      }}
                    >
                      {lane.move}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="row">
        <p role="status" className="soft">
          {said}
        </p>
        <button
          type="button"
          className="main"
          disabled={busy}
          onClick={() => void save()}
        >
          Save plan
        </button>
      </div>
    </>
  );
}

export default function SprintBoard() {
  return (
    <App>
      <Title />
      <Board />
      <Message />
    </App>
  );
}

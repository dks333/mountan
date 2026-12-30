import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
import { useState } from "react";
import "./styles.css";

export const app = defineApp({
  title: "Team usage",
  tool: "get_team_usage",
  examples: {
    "One member over": {
      prompt: "Why does the design team keep hitting its limit?",
      args: { team: "design" },
      data: {
        team: "design",
        limit: 800,
        members: [
          { name: "Ada", calls: 1240 },
          { name: "Lin", calls: 610 },
          { name: "Sol", calls: 340 },
        ],
      },
      answers: { set_team_limit: { limit: 1300 } },
    },
  },
});

type Usage = {
  team: string;
  limit: number;
  members: { name: string; calls: number }[];
};

const MOST = 2000;

function Members({ limit }: { limit: number }) {
  const { data, locale } = useSession<Usage>();
  if (!data.members.length)
    return <p className="soft">Nobody in this team yet</p>;
  return (
    <ul style={{ display: "grid", gap: 14 }}>
      {data.members.map(({ name, calls }) => (
        <li key={name} style={{ display: "grid", gap: 6 }}>
          <div style={{ display: "flex", gap: 12 }}>
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              {name}
            </span>
            <span className="number">
              {calls.toLocaleString(locale)}
              {calls > limit && " over the limit"}
            </span>
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 3,
              background: "var(--fill)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.min(100, (calls / MOST) * 100)}%`,
                borderRadius: 3,
                background: calls > limit ? "var(--bad)" : "var(--ink)",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Limit() {
  const { data, view, locale } = useSession<Usage>();
  const [limit, setLimit] = useState(data.limit);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await view.callTool("set_team_limit", { team: data.team, limit });
      setSaid(`The limit is now ${limit.toLocaleString(locale)}`);
      await view.tellAgent(
        `The user set the limit of the team ${data.team} to ${limit}`,
      );
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Members limit={limit} />
      <label style={{ display: "grid", gap: 6 }}>
        <span style={{ display: "flex" }}>
          <span style={{ flex: 1 }}>Limit per member</span>
          <span className="number">{limit.toLocaleString(locale)}</span>
        </span>
        <input
          type="range"
          min={0}
          max={MOST}
          step={50}
          value={limit}
          style={{ width: "100%", margin: 0, accentColor: "var(--ink)" }}
          onChange={(event) => {
            setLimit(Number(event.target.value));
          }}
        />
      </label>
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
          Set limit
        </button>
      </div>
    </>
  );
}

export default function TeamUsage() {
  return (
    <App>
      <Title />
      <Limit />
      <Message />
    </App>
  );
}

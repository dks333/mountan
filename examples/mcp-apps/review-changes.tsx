import { defineApp } from "mountan";
import { App, Message, Title, useSession } from "mountan/react";
import { useState } from "react";
import "./styles.css";

export const app = defineApp({
  title: "Review changes",
  tool: "get_changes",
  examples: {
    "Three texts": {
      prompt: "Go through the new texts with me",
      data: {
        changes: [
          {
            id: "cta",
            title: "Main button",
            before: "Submit",
            after: "Create account",
          },
          {
            id: "empty",
            title: "Empty list",
            before: "No data",
            after: "Make your first project",
          },
          {
            id: "leave",
            title: "Leave team",
            before: "OK",
            after: "Leave this team",
          },
        ],
      },
      answers: { publish_changes: { published: true } },
    },
  },
});

type Change = { id: string; title: string; before: string; after: string };

function Review() {
  const { data, view } = useSession<{ changes: Change[] }>();
  const [picks, setPicks] = useState<Record<string, boolean>>({});
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const left = data.changes.filter(({ id }) => !(id in picks)).length;
  const accepted = data.changes.filter(({ id }) => picks[id]);

  if (!data.changes.length) return <p className="soft">Nothing to review</p>;

  const publish = async () => {
    setBusy(true);
    try {
      await view.callTool("publish_changes", {
        ids: accepted.map(({ id }) => id),
      });
      setSaid(`Published ${accepted.length}`);
      await view.tellAgent(
        `The user published ${accepted.map(({ title }) => title).join(", ")} and rejected the rest`,
      );
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ul>
        {data.changes.map(({ id, title, before, after }) => (
          <li
            key={id}
            className="row"
            style={{ padding: "12px 0", borderTop: "1px solid var(--rule)" }}
          >
            <div style={{ flex: "1 1 14rem", overflowWrap: "anywhere" }}>
              <h2>{title}</h2>
              <p className="soft">
                <del>{before}</del>
              </p>
              <p>{after}</p>
            </div>
            <div className="row" role="group" aria-label={title}>
              {[true, false].map((accept) => (
                <button
                  key={String(accept)}
                  type="button"
                  aria-pressed={picks[id] === accept}
                  onClick={() => {
                    setPicks((all) => ({ ...all, [id]: accept }));
                  }}
                >
                  {accept ? "Accept" : "Reject"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="row">
        <p role="status" className="soft">
          {said || (left ? `${left} left to decide` : "")}
        </p>
        <button
          type="button"
          className="main"
          disabled={busy || left > 0 || !accepted.length}
          onClick={() => void publish()}
        >
          Publish {accepted.length}
        </button>
      </div>
    </>
  );
}

export default function ReviewChanges() {
  return (
    <App>
      <Title />
      <Review />
      <Message />
    </App>
  );
}

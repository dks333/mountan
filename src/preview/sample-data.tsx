import { useState } from "react";
import { useAddress } from "./address.js";
import { AppPath } from "./app-path.js";
import {
  act,
  edit,
  exampleOf,
  refresh,
  useEdition,
  type App,
  type Edit,
} from "./project.js";
import { unchangedIn } from "./sample.js";
import { Part } from "./sample-part.js";
import { Button } from "./ui/button.js";
import { useCopy } from "./ui/lib/use-copy.js";
import { ScrollArea } from "./ui/scroll-area.js";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group.js";
import { useAction } from "./use-action.js";

function CopyButton({ text }: { text: string }) {
  const { result, copied, copy } = useCopy(text);
  return (
    <Button variant="secondary" onClick={copy}>
      <span role="status">
        {copied ? "Copied" : result === "failed" ? "Copying blocked" : "Copy"}
      </span>
    </Button>
  );
}

function Saving({ app }: { app: App }) {
  const { name, example, changed } = exampleOf(app);
  const save = useAction(async () => {
    const change: Edit = {};
    for (const part of changed)
      Object.assign(change, { [part]: example[part] });
    await act({
      do: "example",
      app: app.name,
      name: name || "Sample",
      example: change,
    });
    await refresh();
    if (!name) edit(app, name, null);
    return undefined;
  });
  const { fresh, parts } = app.writable;
  const stuck = name
    ? changed.some((part) => !parts[name]?.includes(part))
    : !fresh;

  return (
    <div className="grid gap-2">
      {stuck && (
        <p className="text-xs text-muted-foreground">
          Code in the file makes this data, so it cannot be saved from here.
          Copy it instead.
        </p>
      )}
      {save.error && (
        <p role="alert" className="text-xs wrap-anywhere text-destructive">
          {save.error}
        </p>
      )}
      <div className="flex items-center gap-1.5">
        <span className="mr-auto text-xs text-muted-foreground">Not saved</span>
        <Button
          variant="ghost"
          disabled={save.busy}
          onClick={() => {
            edit(app, name, null);
          }}
        >
          Undo
        </Button>
        {stuck ? (
          <CopyButton text={JSON.stringify(example, null, 2)} />
        ) : (
          <Button
            disabled={save.busy}
            onClick={() => {
              save.start();
            }}
          >
            Save
          </Button>
        )}
      </div>
    </div>
  );
}

let asJson = false;

export function SampleData({
  app,
  onError,
}: {
  app: App;
  onError: (title: string, text: string) => void;
}) {
  useEdition();
  const { state } = useAddress();
  const [json, setJson] = useState(asJson);
  const { name, example, changed } = exampleOf(app);
  const look = state === "all" ? "normal" : state;

  const change = (next: Edit) => {
    edit(app, name, next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col text-sm">
      <ScrollArea className="flex-1">
        <div className="grid gap-6 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <AppPath app={app} onError={onError} />
            <ToggleGroup
              aria-label="Edit as"
              value={json ? "json" : "fields"}
              onValueChange={(next) => {
                asJson = next === "json";
                setJson(asJson);
              }}
            >
              <ToggleGroupItem value="fields" className="h-6 px-2 text-xs">
                Fields
              </ToggleGroupItem>
              <ToggleGroupItem value="json" className="h-6 px-2 text-xs">
                JSON
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          {unchangedIn(look, example) && (
            <p className="text-muted-foreground">
              There is no list in this data, so the app looks as it always does.
            </p>
          )}
          <Part
            key={`${name} args`}
            title="Input"
            tool={app.tool}
            add="Add input"
            about="The AI sends these to the tool."
            json={json}
            value={example.args ?? {}}
            onChange={(args) => {
              change({ args });
            }}
          />
          <Part
            key={`${name} data`}
            title="Result"
            tool={app.tool}
            add="Add field"
            about="The tool returns these to the app."
            json={json}
            value={example.data ?? {}}
            onChange={(data) => {
              change({ data });
            }}
          />
          {Object.entries(example.answers ?? {}).map(([tool, answer]) => (
            <Part
              key={`${name} ${tool}`}
              title="Result"
              tool={tool}
              add="Add field"
              about="The tool returns these to the app."
              json={json}
              value={answer}
              onChange={(next) => {
                change({ answers: { ...example.answers, [tool]: next } });
              }}
            />
          ))}
        </div>
      </ScrollArea>
      {changed.length > 0 && (
        <div className="shrink-0 border-t px-4 py-3">
          <Saving key={name} app={app} />
        </div>
      )}
    </div>
  );
}

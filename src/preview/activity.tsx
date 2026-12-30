import { useEffect, useRef, type ReactNode } from "react";
import type { Example } from "../apps/schema.js";
import { answered, dataIn } from "./sample.js";
import { Button } from "./ui/button.js";
import { Code } from "./ui/code-block.js";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./ui/collapsible.js";
import { ScrollArea } from "./ui/scroll-area.js";
import { cn } from "./ui/lib/cn.js";
import type { StateId } from "./surfaces.js";
import type { Entry } from "./use-opening.js";

type Asked = { tool: string; example: Example; look: StateId };

function Part({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </div>
  );
}

const Block = ({ children }: { children: string }) => (
  <Code className="max-h-72">{children}</Code>
);

function Call({
  title,
  args,
  aside,
  children,
}: {
  title: string;
  args: unknown;
  aside?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="flex-row-reverse items-start [&>svg]:mt-1">
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="wrap-anywhere">{title}</span>
          <span className="truncate font-mono text-xs font-normal text-muted-foreground group-data-panel-open:hidden">
            {JSON.stringify(args)}
          </span>
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-3 pl-0">
        <Part title="Input">
          <Block>{JSON.stringify(args, null, 2)}</Block>
        </Part>
        <Part title="Result" aside={aside}>
          {children}
        </Part>
      </CollapsibleContent>
    </Collapsible>
  );
}

const CHARACTERS_PER_TOKEN = 4;

const tokensIn = (text: string) =>
  `About ${Math.ceil(text.length / CHARACTERS_PER_TOKEN).toLocaleString("en-US")} tokens`;

function AgentCall({ tool, example, look }: Asked) {
  const text = answered(dataIn(look, example)).content[0].text;
  const arrived = look !== "loading" && look !== "error";
  return (
    <Call
      title={`Agent called ${tool}`}
      args={example.args ?? {}}
      aside={arrived ? tokensIn(text) : undefined}
    >
      {arrived ? (
        <Block>{text}</Block>
      ) : (
        <p className={look === "error" ? "text-destructive" : undefined}>
          {look === "error" ? "503: Service unavailable" : "Not here yet"}
        </p>
      )}
    </Call>
  );
}

function Line({ entry: { kind, text, bad, answer } }: { entry: Entry }) {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <li ref={ref} className="grid gap-1 py-3 wrap-anywhere">
      {answer === undefined ? (
        <>
          <h2 className={cn("font-medium", bad && "text-destructive")}>
            {kind}
          </h2>
          <p className="whitespace-pre-wrap">{text}</p>
        </>
      ) : (
        <Call title={kind} args={JSON.parse(text) as unknown}>
          <Block>{answer}</Block>
        </Call>
      )}
    </li>
  );
}

export function Activity({
  entries,
  several = false,
  onRestart,
  ...asked
}: Asked & {
  entries: Entry[];
  several?: boolean;
  onRestart: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea className="flex-1">
        <ol
          aria-label="Activity"
          aria-live="polite"
          className="divide-y px-4 py-1 text-sm"
        >
          <li className="py-3">
            <AgentCall {...asked} />
          </li>
          {several ? (
            <li className="py-3 text-muted-foreground">
              Open one state in one tool to follow what the app does.
            </li>
          ) : (
            entries.map((entry) => <Line key={entry.id} entry={entry} />)
          )}
          {!several && !entries.length && (
            <li className="py-3 text-muted-foreground">
              Click something in the app. What it calls and tells the agent
              shows up here.
            </li>
          )}
        </ol>
      </ScrollArea>
      <div className="shrink-0 border-t p-4">
        <Button
          variant="secondary"
          className="ml-auto flex"
          onClick={onRestart}
        >
          Start again
        </Button>
      </div>
    </div>
  );
}

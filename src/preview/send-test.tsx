import { ArrowUp, ChevronDown, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { exampleOf, useEdition, type App } from "./project.js";
import { ToolMark } from "./tool-mark.js";
import { Alert } from "./ui/alert.js";
import { Button } from "./ui/button.js";
import { inputClasses } from "./ui/lib/classes.js";
import { cn } from "./ui/lib/cn.js";
import { Popover, PopoverContent, PopoverTitle } from "./ui/popover.js";
import { RadioList, RadioListItem } from "./ui/radio-list.js";
import { messageFor, useSend, type SendStatus } from "./use-send.js";

const LOOK = {
  setup: "warn",
  failed: "destructive",
  opened: "good",
  sent: "default",
  filled: "default",
  copied: "default",
} as const;

const KEYS = navigator.userAgent.includes("Mac") ? "⌘↵" : "Ctrl ↵";

const headlineFor = (state: SendStatus["state"], name: string) => {
  if (state === "sending") return `Sending to ${name}`;
  if (state === "opened") return `Opened in ${name}`;
  if (state === "setup") return `Waiting for ${name}`;
  if (state === "failed") return "Try again";
  return `Send to ${name}`;
};

export function SendTest({
  app,
  compact = false,
}: {
  app: App;
  compact?: boolean;
}) {
  useEdition();
  const { agents, agent, status, pick, send, remove } = useSend(app);
  const [open, setOpen] = useState(false);
  const [written, setWritten] = useState<{ example: string; text: string }>();
  const bar = useRef<HTMLDivElement>(null);
  const { name } = exampleOf(app);
  const text = written?.example === name ? written.text : messageFor(app);
  const busy = status.state === "sending";
  const none = !!agents && !agent;

  const start = () => {
    if (agent && !busy && text.trim()) send(text);
  };

  const press = () => {
    if (agent?.connected) start();
    setOpen(true);
  };

  const latest = useRef(press);
  latest.current = press;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      latest.current();
    };

    addEventListener("keydown", key);
    return () => {
      removeEventListener("keydown", key);
    };
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        ref={bar}
        className={cn(
          "flex shrink-0 overflow-hidden rounded-md border border-send-border bg-send text-send-foreground",
          compact ? "h-8" : "h-9",
        )}
      >
        <Button
          variant="bare"
          className="h-full min-w-0 flex-1 justify-start gap-2 rounded-r-none pr-2.5 hover:bg-send-hover"
          aria-label={agent ? `Send to ${agent.name}` : "Send a test message"}
          onClick={press}
        >
          {busy || status.state === "setup" ? (
            <LoaderCircle className="animate-spin" />
          ) : agent ? (
            <ToolMark tool={agent.id} />
          ) : (
            <ArrowUp />
          )}
          {!compact && (
            <>
              <span className="truncate">
                {agent
                  ? headlineFor(status.state, agent.name)
                  : "Send a test message"}
              </span>
              <kbd className="ml-auto font-sans text-xs font-normal opacity-55">
                {KEYS}
              </kbd>
            </>
          )}
        </Button>
        <Button
          aria-label="Message and tool"
          aria-expanded={open}
          variant="bare"
          className="h-full w-8 rounded-l-none border-l border-send-foreground/15 px-0 hover:bg-send-hover"
          onClick={() => {
            setOpen(!open);
          }}
        >
          <ChevronDown />
        </Button>
      </div>
      <PopoverContent
        anchor={bar}
        side={compact ? "bottom" : "right"}
        sideOffset={compact ? 8 : 20}
        alignOffset={compact ? 0 : -8}
      >
        <form
          className="grid gap-3 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <PopoverTitle className="px-1.5 pt-0.5">
            Send a test message
          </PopoverTitle>
          <textarea
            aria-label="Message"
            rows={5}
            value={text}
            onChange={(e) => {
              setWritten({ example: name, text: e.target.value });
            }}
            className={cn(inputClasses, "resize-none py-2 leading-5")}
          />
          {none && (
            <Alert>
              No AI tool that can open your app was found on this computer.
            </Alert>
          )}
          {agents && agent && (
            <RadioList
              aria-label="Send to"
              value={agent.id}
              onValueChange={(id) => {
                pick(id);
              }}
            >
              {agents.map(({ id, name: tool }) => (
                <RadioListItem key={id} value={id}>
                  <ToolMark tool={id} />
                  {tool}
                </RadioListItem>
              ))}
            </RadioList>
          )}
          <div aria-live="polite" className="empty:hidden">
            {status.state !== "idle" && status.state !== "sending" && (
              <Alert variant={LOOK[status.state]}>{status.text}</Alert>
            )}
          </div>
          <div className="flex items-center justify-end gap-1.5">
            {agent?.connected && agent.removable && (
              <Button
                variant="ghost"
                className="mr-auto px-1.5"
                onClick={remove}
              >
                Disconnect
              </Button>
            )}
            <Button type="submit" disabled={!agent || busy || !text.trim()}>
              {busy ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
              {busy ? "Sending" : "Send"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

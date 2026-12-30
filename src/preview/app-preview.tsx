import { Button } from "./ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog.js";
import { Wordmark } from "./ui/wordmark.js";
import { Menu, PanelRight } from "lucide-react";
import { useState } from "react";
import { go, useAddress } from "./address.js";
import { AppTree } from "./app-tree.js";
import { Notice } from "./notice.js";
import { Panel } from "./panel.js";
import {
  exampleOf,
  useConnected,
  useSettledEdition,
  useInfo,
  type App,
} from "./project.js";
import { SendTest } from "./send-test.js";
import { ThemeButton } from "./theme-button.js";
import { cn } from "./ui/lib/cn.js";
import { ScrollArea } from "./ui/scroll-area.js";
import { Stage } from "./stage.js";
import { DEFAULT_SURFACE, SURFACES } from "./surfaces.js";
import { useChecks } from "./use-checks.js";
import { useOpening } from "./use-opening.js";
import { useRoom } from "./use-room.js";
import { ViewTitle } from "./view-title.js";

const CARD =
  "flex shrink-0 flex-col overflow-hidden rounded-xl border bg-background";

function ProjectNotices() {
  const info = useInfo();
  const connected = useConnected();
  return (
    <>
      {!connected && (
        <Notice variant="warn" title="The preview has stopped">
          Run mountan dev again. This page reconnects by itself.
        </Notice>
      )}
      {info.error && (
        <Notice
          variant="destructive"
          title="Your last change did not load. This is the version before it."
        >
          <ScrollArea label="Error" className="max-h-48">
            <pre className="font-mono text-xs leading-5 whitespace-pre-wrap">
              {info.error}
            </pre>
          </ScrollArea>
        </Notice>
      )}
    </>
  );
}

export function AppPreview({ app, missing }: { app: App; missing: string }) {
  const v = useAddress();
  const edition = useSettledEdition();
  const [failed, setFailed] = useState<{ title: string; text: string }>();
  const [finding, setFinding] = useState(false);
  const [sheet, setSheet] = useState(false);
  const checks = useChecks(app);
  const surface =
    v.on === "all"
      ? null
      : (SURFACES.find((s) => s.id === v.on) ?? DEFAULT_SURFACE);
  const several = !surface || v.state === "all";
  const key = JSON.stringify([
    app.view,
    exampleOf(app).name,
    surface?.id,
    v.state,
    v.times,
    edition,
  ]);
  const { opening, tell } = useOpening(key);
  const room = useRoom();
  const open = room.details && v.panel;
  const panel = {
    app,
    opening,
    several,
    checks,
    onError: (title: string, text: string) => {
      setFailed({ title, text });
    },
  };

  const bad = opening.entries.filter((entry) => entry.bad);

  return (
    <div className="flex h-dvh gap-3 overflow-hidden bg-ground p-3">
      {room.tree && (
        <nav aria-label="Apps" className={cn(CARD, "w-66 gap-3 p-3 pb-0")}>
          <div className="flex items-center justify-between">
            <Wordmark className="text-base font-semibold" />
            <ThemeButton />
          </div>
          <SendTest app={app} />
          <AppTree app={app} />
        </nav>
      )}
      <main className="flex min-w-0 flex-1 flex-col gap-3">
        <header className="flex min-h-9 shrink-0 items-start gap-2 pl-1">
          {!room.tree && (
            <Dialog open={finding} onOpenChange={setFinding}>
              <DialogTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Open an app"
                    className="text-foreground"
                  />
                }
              >
                <Menu />
              </DialogTrigger>
              <DialogContent side="left" className="flex flex-col gap-5">
                <DialogTitle className="text-base font-semibold">
                  Open an app
                </DialogTitle>
                <AppTree
                  app={app}
                  onPick={() => {
                    setFinding(false);
                  }}
                />
              </DialogContent>
            </Dialog>
          )}
          <ViewTitle app={app} surface={surface} />
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {!room.tree && (
              <>
                <ThemeButton />
                <SendTest app={app} compact />
              </>
            )}
            {!open && (
              <Button
                variant="raised"
                onClick={() => {
                  if (room.details) go({ panel: "on" }, { replace: true });
                  else setSheet(true);
                }}
              >
                <PanelRight />
                Data
              </Button>
            )}
          </div>
          <Dialog open={sheet && !room.details} onOpenChange={setSheet}>
            <DialogContent
              side="right"
              className="w-[min(26rem,calc(100vw-2rem))] p-0"
            >
              <DialogTitle className="sr-only">Data and activity</DialogTitle>
              <Panel {...panel} />
            </DialogContent>
          </Dialog>
        </header>
        <div className="shrink-0 overflow-hidden rounded-lg border bg-background empty:hidden">
          <ProjectNotices />
          {missing && (
            <Notice
              variant="warn"
              title={`There is no app called ${missing}`}
              onClose={() => {
                go({}, { app: app.name, replace: true });
              }}
            >
              This is {app.title}.
            </Notice>
          )}
          {failed && (
            <Notice
              variant="warn"
              title={failed.title}
              onClose={() => {
                setFailed(undefined);
              }}
            >
              {failed.text}
            </Notice>
          )}
          {!open &&
            bad.map((entry) => (
              <Notice key={entry.id} variant="destructive" title={entry.kind}>
                {entry.text}
              </Notice>
            ))}
        </div>
        <Stage app={app} surface={surface} opening={opening} tell={tell} />
      </main>
      {open && (
        <aside
          aria-label="Data and activity"
          className={cn(CARD, "w-[clamp(18rem,25vw,24rem)] overflow-hidden")}
        >
          <Panel
            {...panel}
            onClose={() => {
              go({ panel: null }, { replace: true });
            }}
          />
        </aside>
      )}
    </div>
  );
}

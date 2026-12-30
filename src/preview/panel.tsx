import { PanelRightClose } from "lucide-react";
import { Activity } from "./activity.js";
import { go, reopen, useAddress } from "./address.js";
import { Problems } from "./problems.js";
import { exampleOf, useEdition, type App } from "./project.js";
import { SampleData } from "./sample-data.js";
import { Button } from "./ui/button.js";
import { cn } from "./ui/lib/cn.js";
import { ScrollArea } from "./ui/scroll-area.js";
import { Tabs, TabsList, TabsPanel, TabsTab } from "./ui/tabs.js";
import { Tooltip } from "./ui/tooltip.js";
import type { Checks } from "./use-checks.js";
import type { Opening } from "./use-opening.js";

function Count({ of, bad }: { of: number; bad: boolean }) {
  return (
    of > 0 && (
      <span
        className={cn(
          "text-xs font-normal tabular-nums",
          bad && "text-destructive",
        )}
      >
        {of}
      </span>
    )
  );
}

export function Panel({
  app,
  opening,
  several,
  checks,
  onError,
  onClose,
}: {
  app: App;
  opening: Opening;
  several: boolean;
  checks: Checks;
  onError: (title: string, text: string) => void;
  onClose?: () => void;
}) {
  useEdition();
  const { tab, state } = useAddress();
  const { findings } = checks;
  const entries = several ? [] : opening.entries;
  return (
    <Tabs
      className="h-full"
      value={tab}
      onValueChange={(next: string) => {
        go({ tab: next === "data" ? null : next }, { replace: true });
      }}
    >
      <div className="flex h-[49px] shrink-0 border-b pr-3 pl-4">
        <TabsList className="-mb-px">
          <TabsTab value="data">Data</TabsTab>
          <TabsTab value="activity">
            Activity
            <Count of={entries.length} bad={entries.some((e) => e.bad)} />
          </TabsTab>
          <TabsTab value="problems">
            Problems
            <Count
              of={findings.length}
              bad={findings.some((f) => f.level === "error")}
            />
          </TabsTab>
        </TabsList>
        {onClose && (
          <Tooltip content="Hide this panel">
            <Button
              variant="ghost"
              size="icon"
              className="my-auto ml-auto"
              aria-label="Hide this panel"
              onClick={onClose}
            >
              <PanelRightClose />
            </Button>
          </Tooltip>
        )}
      </div>
      <TabsPanel value="data">
        <SampleData app={app} onError={onError} />
      </TabsPanel>
      <TabsPanel value="activity">
        <Activity
          tool={app.tool}
          example={exampleOf(app).example}
          look={state === "all" ? "normal" : state}
          entries={opening.entries}
          several={several}
          onRestart={reopen}
        />
      </TabsPanel>
      <TabsPanel value="problems">
        <ScrollArea label="Problems" className="h-full">
          <div className="p-4">
            <Problems checks={checks} />
          </div>
        </ScrollArea>
      </TabsPanel>
    </Tabs>
  );
}

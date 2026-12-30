import { Button } from "../ui/button.js";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { Mark } from "../ui/wordmark.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs.js";
import {
  CalendarDays,
  ChartLine,
  CreditCard,
  SlidersHorizontal,
  SquareKanban,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { app } from "../apps/find.js";
import { LiveApp } from "../apps/live-app.js";
import { CopyPrompt } from "../parts/actions.js";
import { Frame } from "../parts/frame.js";
import { useSeen } from "../parts/use-seen.js";
import { useTurn } from "../parts/use-turn.js";
import { PlatformMark } from "../platform-mark.js";
import { platforms, type Platform } from "../platforms.js";

const scenes = [
  {
    id: "analytics",
    name: "Analytics",
    Icon: ChartLine,
    app: app("traffic"),
    reply: "Select a part of the chart, and I will look at that range.",
  },
  {
    id: "settings",
    name: "Settings",
    Icon: SlidersHorizontal,
    app: app("rate-limit"),
    reply: "Drag the line. Nothing changes until you press Apply limit.",
  },
  {
    id: "planning",
    name: "Planning",
    Icon: SquareKanban,
    app: app("sprint-board"),
    reply: "Drag a card to a later lane until the sprint fits.",
  },
  {
    id: "billing",
    name: "Billing",
    Icon: CreditCard,
    app: app("usage-limit"),
    reply: "Move the limit to see the most you would pay, then apply it.",
  },
  {
    id: "booking",
    name: "Booking",
    Icon: CalendarDays,
    app: app("change-booking"),
    reply: "I filled in Saturday and four people. Check the price first.",
  },
];

type Scene = (typeof scenes)[number];

const rail = platforms.filter(
  ({ id }) => !["codex", "claude-code", "antigravity"].includes(id),
);

const short: Record<string, string> = {
  "Microsoft 365": "M365",
  "Grok Build": "Grok",
};

const nameOf = ({ name }: Platform) => short[name] ?? name;

function TurningMark() {
  const { ref, seen } = useSeen<HTMLSpanElement>("0%");
  const turn = useTurn(1540, seen);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="relative mx-[0.06em] inline-block size-[0.86em] align-[-0.13em] tab:size-[43px] desk:size-[58px]"
    >
      {platforms.map((platform, index) => {
        const now = turn % platforms.length === index;
        const last =
          turn > 0 && (turn - 1) % platforms.length === index && !now;
        return (
          <PlatformMark
            key={platform.id}
            platform={platform}
            color
            className={cn(
              "absolute inset-[8%] size-[84%] transition-[opacity,rotate,scale] ease-expo",
              now && "duration-200",
              last && "scale-[0.88] rotate-40 opacity-0 duration-75",
              !now && !last && "scale-[0.88] -rotate-40 opacity-0 duration-0",
            )}
          />
        );
      })}
    </span>
  );
}

function Chip({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-sm font-medium whitespace-nowrap edge",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Conversation({ scene, tool }: { scene: Scene; tool: Platform }) {
  const [asked, setAsked] = useState("");
  const [note, setNote] = useState("");
  const { app: opened, reply } = scene;
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-[11px] bg-card tab:border-l">
      <div className="flex h-[41px] shrink-0 items-center gap-1.5 border-b px-3">
        <Chip>
          <PlatformMark platform={tool} className="size-3.5" />
          {nameOf(tool)}
        </Chip>
        <Chip>{opened.title}</Chip>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 px-4 pt-4 pb-5 tab:px-6">
          <div className="mx-auto max-w-[640px]">
            <p className="ml-auto w-fit max-w-[85%] rounded-[19px] bg-bubble px-4 py-2 text-base leading-5">
              {asked || opened.prompt}
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm text-ink/65">
              <PlatformMark platform={tool} className="text-ink" />
              Opened {opened.title}
            </p>
            <div className="mt-2.5 overflow-hidden rounded-xl border bg-card">
              <LiveApp app={opened} onAsk={setAsked} onNote={setNote} />
            </div>
            <p role="status" className="mt-3 text-base leading-5">
              {note || reply}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stage() {
  const { ref, seen } = useSeen<HTMLDivElement>("0%");
  const [scene, setScene] = useState(scenes[0].id);
  const [tour, setTour] = useState(true);
  const [toolId, setToolId] = useState(rail[0].id);
  const tool = rail.find(({ id }) => id === toolId) ?? rail[0];

  const stop = () => {
    setTour(false);
  };

  useEffect(() => {
    const enter = () => {
      const { activeElement } = document;
      if (
        activeElement instanceof HTMLIFrameElement &&
        ref.current?.contains(activeElement)
      )
        setTour(false);
    };

    addEventListener("blur", enter);
    return () => {
      removeEventListener("blur", enter);
    };
  }, [ref]);

  return (
    <Tabs
      ref={ref}
      value={scene}
      onValueChange={(next: string) => {
        setScene(next);
        stop();
      }}
      onPointerDown={stop}
      onFocus={stop}
      className="group/tour"
      data-idle={!seen || undefined}
    >
      <div className="relative">
        <span className="rule top-0 z-1" />
        <span className="rule -bottom-px z-1" />
        <TabsList
          aria-label="Examples of apps"
          className="grid h-[66px] grid-cols-5 gap-0 divide-x overflow-visible *:data-[slot=tabs-indicator]:hidden max-tab:mx-5 max-tab:border-x tab:h-20"
        >
          {scenes.map(({ id, name, Icon }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="relative h-full p-1 text-xs font-[520] tracking-[-0.02em] text-ink/65 transition-[color,background-color] duration-200 hover:bg-ink/2 hover:text-ink/65 data-active:text-ink nth-5:-mr-[0.05px] nth-5:border-transparent max-[359px]:p-px tab:p-2 tab:text-[15px] desk:text-[18px] desk:leading-5"
            >
              <span className="flex size-full items-center justify-center gap-2 max-tab:flex-col max-tab:gap-1">
                <Icon strokeWidth={2.2} className="size-3.5 desk:size-4" />
                {name}
              </span>
              {scene === id && (
                <span
                  onAnimationEnd={() => {
                    const at = scenes.findIndex((other) => other.id === id);
                    setScene(scenes[(at + 1) % scenes.length].id);
                  }}
                  className={cn(
                    "absolute inset-x-0 bottom-0 h-0.5 origin-left bg-ink/50 in-nth-5:-right-px",
                    tour &&
                      "animate-load group-hover/tour:[animation-play-state:paused] group-data-idle/tour:[animation-play-state:paused]",
                  )}
                />
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div className="relative overflow-x-clip px-[25px] py-1 tab:p-1 desk:p-2">
        <div className="grid w-[calc(100vw-50px)] rounded-xl border bg-rail shadow-product tab:min-h-[718px] tab:w-full tab:grid-cols-[64px_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-3 py-2 max-tab:hidden">
            <span className="mb-1 grid size-6.75 place-items-center rounded-[10px] bg-accent">
              <Mark className="h-3" />
            </span>
            {rail.map((platform) => (
              <Button
                key={platform.id}
                variant="ghost"
                aria-pressed={platform === tool}
                aria-label={`Show it in ${nameOf(platform)}`}
                onClick={() => {
                  setToolId(platform.id);
                }}
                className="group/tool h-auto w-14 flex-col gap-1 p-0 text-xs font-[450] tracking-[-0.02em] text-ink/65 duration-200 hover:bg-transparent hover:text-ink active:scale-100 aria-pressed:text-ink"
              >
                <span className="grid size-6.75 place-items-center rounded-[10px] transition-[background-color,scale] duration-200 group-hover/tool:bg-ink/5 group-active/tool:scale-95 group-aria-pressed/tool:bg-selected">
                  <PlatformMark platform={platform} className="size-3.75" />
                </span>
                {nameOf(platform)}
              </Button>
            ))}
          </div>
          {scenes.map((item) => (
            <TabsContent
              key={item.id}
              value={item.id}
              keepMounted
              tabIndex={-1}
              render={(panel, { hidden }) => (
                <div {...panel} hidden={undefined} inert={hidden} />
              )}
              className="col-start-1 row-start-1 min-h-0 overflow-hidden rounded-[11px] data-hidden:invisible tab:col-start-2"
            >
              <Conversation scene={item} tool={tool} />
            </TabsContent>
          ))}
        </div>
      </div>
      <span className="rule" />
    </Tabs>
  );
}

function Tools() {
  return (
    <div className="relative mt-10 max-tab:mx-5 max-tab:border-x tab:mt-24">
      <span className="rule top-0" />
      <div className="grid desk:h-60 desk:grid-cols-[357px_minmax(0,1fr)]">
        <a
          href="/docs/client-compatibility"
          className="group/more flex flex-col p-5 transition-colors duration-200 hover:bg-muted max-desk:border-b tab:p-6"
        >
          <span className="text-[16px] leading-[17.6px] font-[520] tracking-[-0.02em]">
            Opens in your favorite AI tools
          </span>
          <span className="mt-2 text-[16px] leading-[21.6px] font-[450] tracking-[-0.0125em] text-ink/65">
            Most show the app right in the chat. Some show only text, in some or
            all versions, and we say which.
          </span>
          <span className="mt-auto pt-5">
            <span className="link">What each one shows</span>
          </span>
        </a>
        <ul className="grid grid-cols-2 tab:grid-cols-5 desk:border-l">
          {platforms.map((platform) => (
            <li
              key={platform.id}
              className="flex h-[88px] items-center justify-center gap-2 border-r border-b text-[15px] font-[560] tracking-[-0.03em] transition-colors duration-200 hover:bg-muted max-tab:nth-[2n]:border-r-0 tab:h-24 tab:nth-[5n]:border-r-0 tab:nth-[n+6]:border-b-0 desk:h-[120px]"
            >
              <PlatformMark platform={platform} className="size-4.5" />
              {nameOf(platform)}
            </li>
          ))}
        </ul>
      </div>
      <span className="rule bottom-0" />
    </div>
  );
}

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="scroll-mt-40 overflow-x-clip"
    >
      <div className="px-5 pt-10 pb-12 tab:pt-18 tab:pb-16 tab:text-center">
        <h1 id="hero-title" className="grid gap-1 title-1 desk:gap-0">
          <span className="block">Put your product</span>{" "}
          <span className="block">
            inside the <TurningMark /> AI&nbsp;chat.
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-[552px] text-[16px] leading-[22.4px] font-[420] tracking-[-0.02em] text-pretty text-ink/65 desk:mt-[17px]">
          People ask an AI before they open your website. Mountan gives your MCP
          tools a view, made with your React components, that opens right in
          that chat.
        </p>
        <CopyPrompt className="mt-7" />
      </div>
      <Frame className="tab:w-[calc(100%-64px)]">
        <Stage />
        <Tools />
      </Frame>
    </section>
  );
}

import { cn } from "../../src/preview/ui/lib/cn.js";
import { Component, FileCode, Palette, Server } from "lucide-react";
import { useState } from "react";
import { Card, Feature } from "../parts/feature.js";
import { PlatformMark } from "../platform-mark.js";
import { platforms } from "../platforms.js";

const sources = [
  {
    id: "server",
    name: "Your MCP server",
    note: "Tools, data and sign-in",
    Icon: Server,
  },
  {
    id: "components",
    name: "React components",
    note: "From your own product",
    Icon: Component,
  },
  {
    id: "styles",
    name: "Your styles",
    note: "Tailwind, CSS or Sass",
    Icon: Palette,
  },
];

const views = [
  { name: "traffic", does: "Select a spike and ask about it" },
  { name: "rate-limit", does: "See who a limit would block" },
  { name: "sprint-board", does: "Move work until it fits" },
  { name: "usage-limit", does: "See the bill before a change" },
  { name: "change-booking", does: "See the new price first" },
  { name: "team-usage", does: "Find who needs a higher limit" },
];

const ROW = 66;
const H = ROW * views.length;
const W = 130;
const BOX = 84;
const DASHES = `28 4 ${"3 4 ".repeat(60).trim()}`;

const sourceY = (index: number) =>
  BOX / 2 + (index * (H - BOX)) / (sources.length - 1);

const toolY = (index: number) => ((index + 0.5) * H) / platforms.length;

const curve = (from: number, to: number) =>
  `M0 ${from}C${W / 2} ${from} ${W / 2} ${to} ${W} ${to}`;

const into = sources.map(({ id }, index) => ({
  id,
  dashed: false,
  d: curve(sourceY(index), H / 2),
}));

const out = platforms.map(({ id, shows }, index) => ({
  id,
  dashed: shows !== "view",
  d: curve(H / 2, toolY(index)),
}));

function Lines({
  lines,
  active,
}: {
  lines: typeof into;
  active: string | undefined;
}) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      aria-hidden="true"
      className="fill-none"
    >
      {lines.map(({ id, d, dashed }) => (
        <path
          key={id}
          d={d}
          strokeDasharray={dashed ? DASHES : undefined}
          className="stroke-wire"
        />
      ))}
      {lines.map(({ id, d }) => (
        <path
          key={id}
          d={d}
          pathLength={1}
          strokeWidth={1.5}
          strokeDasharray="1 1"
          className={cn(
            "stroke-ink",
            active === id
              ? "transition-[stroke-dashoffset] duration-500 ease-expo [stroke-dashoffset:0]"
              : "opacity-0 [stroke-dashoffset:1] [transition:opacity_200ms,stroke-dashoffset_0s_200ms]",
          )}
        />
      ))}
    </svg>
  );
}

export function Flow() {
  const [active, setActive] = useState<string>();
  const note = platforms.find(({ id }) => id === active)?.note;

  const point = (id: string) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setActive(id);
    },
    onPointerLeave: () => {
      setActive(undefined);
    },
  });

  const sourceList = (
    <ul
      aria-label="What you have"
      className="flex gap-2 desk:flex-col desk:justify-between desk:gap-0"
    >
      {sources.map(({ id, name, note: text, Icon }) => (
        <li
          key={id}
          {...point(id)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border bg-sheet p-3 transition-shadow duration-300 hover:shadow-menu max-desk:flex-col max-desk:items-start max-desk:gap-2 desk:h-[84px] desk:flex-none desk:px-4"
        >
          <Icon className="size-4.5 shrink-0" strokeWidth={1.8} />
          <span className="min-w-0">
            <span className="block font-medium max-tab:text-sm">{name}</span>
            <span className="block text-sm leading-4.5 text-ink/65 max-tab:hidden">
              {text}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <Feature
      id="flow"
      title={["Connect once,", "open in your favorite AI\u00a0tools"]}
      lead="One set of apps to look after."
      text="Mountan bundles what you already have, and your own server sends it. The same apps go to every tool."
      stage={
        <Card>
          <div className="flex h-[76px] items-center border-b px-5">
            <div>
              <p className="text-[18px] leading-6 font-semibold tracking-[-0.02em]">
                One MCP server
              </p>
              <p className="text-ink/65">Each app is one file.</p>
            </div>
          </div>
          <div className="grid gap-4 p-4 tab:p-6 desk:grid-cols-[260px_130px_minmax(0,1fr)_130px_280px] desk:gap-0 desk:pt-5">
            {sourceList}
            <div className="max-desk:hidden">
              <Lines lines={into} active={active} />
            </div>
            <ul
              aria-label="Apps"
              className="overflow-hidden rounded-xl border bg-sheet"
            >
              {views.map(({ name, does }) => (
                <li
                  key={name}
                  className="flex items-center gap-3 border-ink/6 px-3 py-2.5 not-first:border-t desk:h-[66px] desk:px-4"
                >
                  <FileCode
                    className="size-4 shrink-0 text-ink/65"
                    strokeWidth={1.8}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-sm">
                      {name}.tsx
                    </span>
                    <span className="block text-sm leading-4.5 text-ink/65">
                      {does}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="max-desk:hidden">
              <Lines lines={out} active={active} />
            </div>
            <ul
              aria-label="Where it opens"
              className="grid grid-cols-5 gap-2 desk:grid-cols-1 desk:grid-rows-10 desk:gap-0"
            >
              {platforms.map((platform) => (
                <li
                  key={platform.id}
                  title={platform.name}
                  {...point(platform.id)}
                  className="flex h-11 items-center justify-center gap-3 rounded-md border text-ink/70 transition-colors duration-200 hover:bg-ink/3 hover:text-ink desk:h-full desk:justify-start desk:border-0 desk:px-3"
                >
                  <PlatformMark platform={platform} className="size-4.5" />
                  <span className="max-desk:sr-only">{platform.name}</span>
                  <span className="sr-only">{platform.note}</span>
                </li>
              ))}
            </ul>
            <p
              data-slot="tool-note"
              className="min-h-16 rounded-xl border px-3 py-2.5 text-sm text-pretty text-ink/65 desk:col-start-3 desk:mt-3 desk:px-4"
            >
              {note ?? (
                <>
                  <span className="max-desk:hidden">Dashed lines</span>
                  <span className="desk:hidden">Some of the tools</span> get
                  only the text of your tool, in some or all versions.
                </>
              )}
            </p>
          </div>
        </Card>
      }
      columns={[
        {
          title: "Your server stays yours",
          text: "Mountan hosts nothing. Sign-in, permissions and data stay in your MCP server, the way they are today.",
          link: {
            href: "/docs/own-server#keep-your-own-checks",
            name: "Keep your checks",
          },
        },
        {
          title: "Your own look",
          text: "Import the components and styles of your product, in light mode and in dark mode. Mountan brings no design of its own.",
          link: {
            href: "/docs/apps#use-your-own-components",
            name: "Use your components",
          },
        },
        {
          title: "One line in your tool",
          text: "The tool keeps its name, its arguments and its answer. AI tools that cannot show an app still get the text.",
          link: { href: "/docs/own-server", name: "Attach an app" },
        },
      ]}
    />
  );
}

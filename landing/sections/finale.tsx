import { cn } from "../../src/preview/ui/lib/cn.js";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { app } from "../apps/find.js";
import { LiveApp } from "../apps/live-app.js";
import { BigLogo } from "../parts/big-logo.js";
import { GitHubLink } from "../parts/github-link.js";
import { Frame } from "../parts/frame.js";
import { Questions } from "./questions.js";

const links = [
  { href: "/docs", name: "Docs" },
  { href: "/docs/client-compatibility", name: "Tools" },
];

const quiet =
  "rounded-sm text-(--now-ink)/65 transition-colors duration-160 hover:text-(--now-ink)";

function useDark() {
  const ref = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const read = () => {
      if (!ref.current) return;
      setDark(ref.current.getBoundingClientRect().top < innerHeight / 2);
    };

    read();
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => {
      removeEventListener("scroll", read);
      removeEventListener("resize", read);
    };
  }, []);

  return { ref, dark };
}

export function Finale() {
  const { ref, dark } = useDark();

  const mix = (light: string, night: string) =>
    `color-mix(in srgb, ${night} calc(var(--dark) * 100%), ${light})`;

  const now: CSSProperties & Record<`--${string}`, string | number> = {
    "--dark": dark ? 1 : 0,
    "--now-page": mix("var(--ui-background)", "#171717"),
    "--now-ink": mix("var(--ui-foreground)", "#fdfdfd"),
    "--now-edge": mix("var(--hairline)", "#ffffff1a"),
    "--ui-border": mix("light-dark(#ebebeb, #252525)", "#2b2b2b"),
    "--ui-ring": "var(--now-ink)",
  };

  return (
    <div
      style={now}
      className="overflow-x-clip bg-(--now-page) text-(--now-ink) transition-[--dark] duration-280 ease-expo"
    >
      <Frame className="[border-image:linear-gradient(var(--ui-border)_calc(100%-560px),transparent)_1]">
        <section id="questions" aria-labelledby="questions-title">
          <Questions />
        </section>
        <section
          ref={ref}
          aria-labelledby="cta-title"
          className="relative h-[476px] tab:h-[806px] desk:h-[747px]"
        >
          <span className="rule top-0 desk:top-[120px]" />
          <div className="px-5 pt-16 tab:px-6 tab:pt-24 desk:pt-36">
            <h2
              id="cta-title"
              className="max-w-[400px] text-[32px] leading-[35.2px] font-medium tracking-[-0.03em] text-balance tab:text-[40px] tab:leading-[44px] desk:text-[48px] desk:leading-[55.2px]"
            >
              Put your first app in the chat
            </h2>
          </div>
          <div
            inert
            className="absolute top-[174px] right-5 left-5 h-[271px] rounded-t-[20px] border border-b-0 mask-[linear-gradient(90deg,black_45%,transparent_96%),linear-gradient(black_45%,transparent_95%)] mask-intersect p-2 tab:top-[266px] tab:right-6 tab:left-6 tab:h-[504px] desk:top-[120px] desk:right-0 desk:left-[623px]"
          >
            <div className="relative size-full overflow-hidden rounded-t-[11px] border border-b-0 border-(--now-edge) bg-popover bg-clip-padding">
              <LiveApp
                app={app("traffic")}
                theme="light"
                title="Traffic in light mode"
              />
              <div className="absolute inset-0 bg-[#171717] opacity-(--dark)">
                <LiveApp
                  app={app("traffic")}
                  theme="dark"
                  title="Traffic in dark mode"
                />
              </div>
            </div>
          </div>
        </section>
      </Frame>
      <footer className="mx-auto w-full max-w-[1248px] overflow-y-clip pt-14 tab:pt-20">
        <BigLogo />
        <div className="relative flex text-base leading-5 tracking-[-0.2px] max-tab:flex-col tab:px-2 desk:px-0">
          <span className="rule top-0" />
          <nav
            aria-label="Footer"
            className="flex h-14 items-center gap-6 px-5 font-medium tab:h-18 tab:px-6"
          >
            {links.map(({ href, name }) => (
              <a key={href} href={href} className={cn(quiet, "py-1")}>
                {name}
              </a>
            ))}
          </nav>
          <div className="flex items-center justify-end px-5 max-tab:absolute max-tab:right-0 max-tab:bottom-0 max-tab:h-14 tab:flex-1 tab:px-6">
            <GitHubLink className={quiet} />
            <a
              href="https://x.com/kaishan_ding"
              aria-label="Kaishan Ding on X"
              className={cn(quiet, "-mr-2 grid size-9 place-items-center")}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-4 fill-current"
              >
                <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { agentPrompt } from "../prompt.js";
import { track } from "../track.js";
import { cn } from "../../src/preview/ui/lib/cn.js";
import { useCopy } from "../ui/use-copy.js";

const labels = ["Copy prompt for your agent", "Now paste it in your agent"];

const glide =
  "transition-[translate,opacity,scale,stroke-dashoffset] duration-450 ease-expo";

function Label({ copied }: { copied: boolean }) {
  return (
    <span className="relative grid overflow-hidden">
      {labels.map((label, index) => {
        const shown = copied === (index === 1);
        return (
          <span
            key={label}
            aria-hidden={!shown}
            className={cn(
              "col-start-1 row-start-1",
              glide,
              !shown && "opacity-0",
              !shown && (index ? "translate-y-full" : "-translate-y-full"),
            )}
          >
            {label}
          </span>
        );
      })}
    </span>
  );
}

function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative grid size-9 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary"
    >
      <svg
        viewBox="0 0 20 20"
        className="size-5 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <g
          className={cn("origin-center", glide, copied && "scale-50 opacity-0")}
        >
          <path
            d="M12.5 7.25v-1.5a2 2 0 0 0-2-2h-4.75a2 2 0 0 0-2 2v4.75a2 2 0 0 0 2 2h1.5"
            className={cn(
              glide,
              "group-hover:-translate-x-[0.8px] group-hover:-translate-y-[0.8px]",
            )}
          />
          <rect
            x="7.25"
            y="7.25"
            width="9"
            height="9"
            rx="2"
            className={cn(
              glide,
              "group-hover:translate-x-[0.8px] group-hover:translate-y-[0.8px]",
            )}
          />
        </g>
        <path
          d="m5 10.5 3.4 3.4L15.2 6.6"
          pathLength="1"
          strokeDasharray="1 1.5"
          className={cn(
            glide,
            copied ? "delay-100" : "opacity-0 [stroke-dashoffset:1]",
          )}
        />
      </svg>
    </span>
  );
}

export function CopyPrompt({ className }: { className?: string }) {
  const { result, copied, copy } = useCopy(agentPrompt, 3000);

  return (
    <div
      className={cn("flex flex-col items-start tab:items-center", className)}
    >
      <button
        type="button"
        aria-describedby="prompt-goal"
        onClick={() => {
          track("copy_prompt");
          copy();
        }}
        className="group flex h-12 items-center gap-4 rounded-full bg-primary p-1.5 pl-5 text-[15px] leading-5 font-medium tracking-[-0.015em] whitespace-nowrap text-primary-foreground shadow-[0_1px_2px_#00000040,0_14px_28px_-10px_#00000066] transition-[scale] duration-200 ease-expo active:scale-[0.98]"
      >
        <Label copied={copied} />
        <CopyIcon copied={copied} />
      </button>
      <p
        id="prompt-goal"
        className="mt-4 text-base leading-5 tracking-[-0.01em] text-pretty text-ink/65"
      >
        {result === "failed"
          ? "Your browser blocked copying. Allow the clipboard and try again."
          : "It finds the MCP Apps your product needs, then builds the one you pick."}
      </p>
      <p role="status" className="sr-only">
        {result === "failed"
          ? "The prompt was not copied."
          : copied
            ? "Copied. Now paste it into your coding agent."
            : ""}
      </p>
    </div>
  );
}

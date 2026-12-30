import { markBox, markPaths } from "../../src/preview/ui/lib/mark.js";
import { cn } from "../../src/preview/ui/lib/cn.js";

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={markBox}
      aria-hidden="true"
      className={cn("h-4 w-auto shrink-0 fill-current", className)}
    >
      {markPaths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      data-slot="wordmark"
      className={cn(
        "inline-flex items-center gap-2 text-lg font-medium tracking-tight",
        className,
      )}
    >
      <Mark />
      Mountan
    </span>
  );
}

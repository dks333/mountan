import type { ComponentProps } from "react";
import { cn } from "../../src/preview/ui/lib/cn.js";

export function Meter({
  className,
  value,
  limit,
  max = 1,
  ...props
}: Omit<ComponentProps<"span">, "children"> & {
  value: number;
  limit?: number | undefined;
  max?: number | undefined;
}) {
  const share = (of: number) =>
    `${Math.min(1, Math.max(0, of / (max || 1))) * 100}%`;

  const over = limit !== undefined && value > limit;

  return (
    <span
      aria-hidden
      data-slot="meter"
      className={cn(
        "relative block h-2 w-full overflow-hidden rounded-[3px] bg-muted",
        className,
      )}
      {...props}
    >
      {over && (
        <span
          className="absolute inset-y-0 left-0 bg-destructive"
          style={{ width: share(value) }}
        />
      )}
      <span
        className={cn(
          "absolute inset-y-0 left-0 bg-series-1",
          over ? "border-r-2 border-background" : "rounded-r-[3px]",
        )}
        style={{ width: share(over ? limit : value) }}
      />
    </span>
  );
}

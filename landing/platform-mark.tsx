import { cn } from "../src/preview/ui/lib/cn.js";
import type { Platform } from "./platforms.js";

export function PlatformMark({
  platform: { mark, colorMark, size = 1 },
  color = false,
  className,
}: {
  platform: Platform;
  color?: boolean;
  className?: string;
}) {
  if (color && colorMark !== mark)
    return (
      <img
        src={colorMark}
        alt=""
        aria-hidden="true"
        className={cn("size-4 shrink-0 object-contain", className)}
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cn("size-4 shrink-0 bg-current", className)}
      style={{
        mask: `url("${mark}") center / contain no-repeat`,
        transform: `scale(${size})`,
      }}
    />
  );
}

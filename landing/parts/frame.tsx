import { cn } from "../../src/preview/ui/lib/cn.js";
import type { ReactNode } from "react";

export function Frame({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto w-full tab:w-[calc(100%-16px)] tab:border-x desk:w-[1248px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Heading({
  id,
  lines: [first, second],
  children,
}: {
  id: string;
  lines: [string, string];
  children?: ReactNode;
}) {
  return (
    <div className="grid items-center gap-x-8 px-5 tab:grid-cols-[2fr_1fr] tab:px-6 desk:grid-cols-[780px_360px] desk:gap-x-15">
      <h2 id={`${id}-title`} className="title-2">
        {first}
        <br />
        {second}
      </h2>
      {children && <div className="pt-6 tab:pt-0">{children}</div>}
    </div>
  );
}

import { cn } from "../../src/preview/ui/lib/cn.js";
import type { ReactNode } from "react";

export function More({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={cn("group/more rounded-sm link", className)}>
      {children}
    </a>
  );
}

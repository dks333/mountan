import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import type { ComponentProps, ReactElement, Ref } from "react";
import { cn } from "./lib/cn.js";

function ScrollBar({
  orientation,
}: {
  orientation: "vertical" | "horizontal";
}) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-bar"
      orientation={orientation}
      className={cn(
        "group/bar pointer-events-none z-10 flex items-center opacity-0 transition-opacity duration-150 data-hovering:pointer-events-auto data-hovering:opacity-100 data-scrolling:pointer-events-auto data-scrolling:opacity-100 data-scrolling:duration-0",
        orientation === "vertical" ? "w-3 flex-col py-2" : "h-2 px-2",
      )}
    >
      <ScrollAreaPrimitive.Thumb
        className={cn(
          "rounded-full bg-foreground/25 transition-colors duration-100 group-hover/bar:bg-foreground/45",
          orientation === "vertical" ? "w-1" : "h-1",
        )}
      />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

const SHADOWS = {
  vertical:
    "before:inset-x-0 before:top-0 before:h-3 before:bg-linear-to-b after:inset-x-0 after:bottom-0 after:h-3 after:bg-linear-to-t data-overflow-y-start:before:opacity-100 data-overflow-y-end:after:opacity-100",
  horizontal:
    "before:inset-y-0 before:left-0 before:w-3 before:bg-linear-to-r after:inset-y-0 after:right-0 after:w-3 after:bg-linear-to-l data-overflow-x-start:before:opacity-100 data-overflow-x-end:after:opacity-100",
};

function ScrollArea({
  className,
  children,
  label,
  orientation = "vertical",
  render,
  view,
  ...props
}: ComponentProps<"div"> & {
  label?: string;
  orientation?: "vertical" | "horizontal";
  render?: ReactElement;
  view?: Ref<HTMLDivElement>;
}) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn(
        "flex min-h-0 min-w-0 flex-col before:pointer-events-none before:absolute before:z-5 before:from-scroll-shadow before:opacity-0 before:transition-opacity before:duration-150 after:pointer-events-none after:absolute after:z-5 after:from-scroll-shadow after:opacity-0 after:transition-opacity after:duration-150",
        SHADOWS[orientation],
        className,
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={view}
        className="min-h-0 flex-1 overscroll-contain rounded-[inherit] focus-inset"
        {...(label ? { role: "group", "aria-label": label } : { tabIndex: -1 })}
        render={render}
      >
        <ScrollAreaPrimitive.Content
          {...(orientation === "vertical" ? { style: { minWidth: 0 } } : {})}
        >
          {children}
        </ScrollAreaPrimitive.Content>
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar orientation={orientation} />
    </ScrollAreaPrimitive.Root>
  );
}

export { ScrollArea };

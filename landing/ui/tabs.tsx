import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn, type Styled } from "../../src/preview/ui/lib/cn.js";

const Tabs = TabsPrimitive.Root;

function TabsList({
  className,
  children,
  ...props
}: Styled<TabsPrimitive.List.Props>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "relative flex items-stretch gap-5 overflow-x-auto",
        className,
      )}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className="pointer-events-none absolute bottom-0 left-(--active-tab-left) h-0.5 w-(--active-tab-width) bg-foreground transition-[left,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
      />
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, ...props }: Styled<TabsPrimitive.Tab.Props>) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground focus-inset transition-[color] duration-150 select-none hover:text-foreground data-active:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: Styled<TabsPrimitive.Panel.Props>) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("min-w-0", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { Plus } from "lucide-react";
import { cn, type Styled } from "../../src/preview/ui/lib/cn.js";

function Accordion({
  className,
  ...props
}: Styled<AccordionPrimitive.Root.Props>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("divide-y", className)}
      {...props}
    />
  );
}

const AccordionItem = AccordionPrimitive.Item;

function AccordionTrigger({
  className,
  children,
  ...props
}: Styled<AccordionPrimitive.Trigger.Props>) {
  return (
    <AccordionPrimitive.Header>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group/question flex w-full items-center justify-between gap-4 rounded-sm py-4 text-left font-medium",
          className,
        )}
        {...props}
      >
        {children}
        <Plus className="size-4 shrink-0 opacity-50 transition-[rotate,opacity] duration-300 ease-out group-hover/question:opacity-100 group-data-panel-open/question:rotate-45" />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: Styled<AccordionPrimitive.Panel.Props>) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-300 ease-out data-ending-style:h-0 data-starting-style:h-0"
      {...props}
    >
      <div className={cn("pb-6", className)}>{children}</div>
    </AccordionPrimitive.Panel>
  );
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };

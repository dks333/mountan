import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { Check } from "lucide-react";
import { cn, type Styled } from "./lib/cn.js";

function RadioList<Value extends string>({
  className,
  ...props
}: Styled<RadioGroupPrimitive.Props<Value>>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-list"
      className={cn("grid gap-px", className)}
      {...props}
    />
  );
}

function RadioListItem({
  className,
  children,
  ...props
}: Styled<RadioPrimitive.Root.Props>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-list-item"
      className={cn(
        "group flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm focus-inset select-none hover:bg-accent data-checked:bg-selected data-checked:font-medium",
        className,
      )}
      {...props}
    >
      {children}
      <Check className="ml-auto hidden size-3.5 group-data-checked:block" />
    </RadioPrimitive.Root>
  );
}

export { RadioList, RadioListItem };

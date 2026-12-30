import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn, type Styled } from "./lib/cn.js";

function Switch({ className, ...props }: Styled<SwitchPrimitive.Root.Props>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "flex h-4.5 w-7.5 shrink-0 cursor-pointer rounded-full bg-input p-0.5 transition-colors duration-150 data-checked:bg-primary",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-3.5 rounded-full bg-white shadow-raised transition-transform duration-150 data-checked:translate-x-3 data-checked:bg-primary-foreground" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

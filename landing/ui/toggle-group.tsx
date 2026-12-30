import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn, type Styled } from "../../src/preview/ui/lib/cn.js";

function ToggleGroup<Value extends string>({
  className,
  children,
  ...props
}: Styled<RadioGroupPrimitive.Props<Value>>) {
  return (
    <RadioGroupPrimitive
      data-slot="toggle-group"
      className={cn(
        "group/toggle relative isolate flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-md bg-muted p-0.5 [anchor-scope:--toggle]",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        data-slot="toggle-group-indicator"
        className="pointer-events-none absolute top-[anchor(top)] left-[anchor(left)] -z-1 hidden h-[anchor-size(height)] w-[anchor-size(width)] rounded-[calc(var(--ui-radius)-2px)] bg-raised shadow-raised transition-[top,left,width,height] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] [position-anchor:--toggle] supports-[anchor-scope:all]:group-has-data-checked/toggle:block"
      />
      {children}
    </RadioGroupPrimitive>
  );
}

function ToggleGroupItem({
  className,
  ...props
}: Styled<RadioPrimitive.Root.Props>) {
  return (
    <RadioPrimitive.Root
      data-slot="toggle-group-item"
      className={cn(
        "inline-flex h-7 min-w-7 cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--ui-radius)-2px)] px-3 text-sm whitespace-nowrap text-muted-foreground transition-[color] duration-150 select-none hover:text-foreground data-checked:text-foreground data-checked:[anchor-name:--toggle] not-supports-[anchor-scope:all]:data-checked:bg-raised not-supports-[anchor-scope:all]:data-checked:shadow-raised data-disabled:pointer-events-none data-disabled:opacity-40 max-[420px]:px-2 [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };

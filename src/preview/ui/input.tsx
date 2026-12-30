import { Input as InputPrimitive } from "@base-ui/react/input";
import { inputClasses } from "./lib/classes.js";
import { cn, type Styled } from "./lib/cn.js";

function Input({ className, ...props }: Styled<InputPrimitive.Props>) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(inputClasses, "h-8", className)}
      {...props}
    />
  );
}

export { Input };

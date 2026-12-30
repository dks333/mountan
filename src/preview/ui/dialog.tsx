import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn, type Styled } from "./lib/cn.js";
import { Button } from "./button.js";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;

function DialogContent({
  className,
  children,
  side,
  ...props
}: Styled<DialogPrimitive.Popup.Props> & {
  side: "left" | "right";
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed z-50 bg-popover text-popover-foreground shadow-overlay outline-none",
          side === "left" &&
            "inset-y-0 left-0 w-[min(20rem,calc(100vw-2rem))] p-5 transition-transform duration-200 ease-out data-ending-style:-translate-x-full data-starting-style:-translate-x-full",
          side === "right" &&
            "inset-y-0 right-0 w-[min(22rem,calc(100vw-2rem))] p-6 transition-transform duration-200 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full",
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-4 right-4"
              aria-label="Close"
            />
          }
        >
          <X />
        </DialogPrimitive.Close>
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({
  className,
  ...props
}: Styled<DialogPrimitive.Title.Props>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("pr-8 text-xl font-medium", className)}
      {...props}
    />
  );
}

export { Dialog, DialogContent, DialogTitle, DialogTrigger };

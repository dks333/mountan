import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn, type Styled } from "../../src/preview/ui/lib/cn.js";
import { Button } from "./button.js";

const Dialog = DialogPrimitive.Root;

function DialogContent({
  className,
  children,
  ...props
}: Styled<DialogPrimitive.Popup.Props>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed inset-y-0 right-0 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto bg-popover p-6 text-popover-foreground shadow-overlay transition-transform duration-200 ease-out outline-none data-ending-style:translate-x-full data-starting-style:translate-x-full",
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          render={
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-px size-11"
              aria-label="Close"
            />
          }
        >
          <X className="size-5" />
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

export { Dialog, DialogContent, DialogTitle };

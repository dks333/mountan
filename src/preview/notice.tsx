import { Alert, AlertTitle } from "./ui/alert.js";
import { Button } from "./ui/button.js";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Notice({
  variant,
  title,
  onClose,
  action,
  children,
}: {
  variant: "warn" | "destructive";
  title: string;
  onClose?: () => void;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Alert
      variant={variant}
      className="shrink-0 rounded-none px-5 py-3 whitespace-normal"
    >
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <AlertTitle>{title}</AlertTitle>
          {children}
        </div>
        {action}
        {onClose && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close"
            className="-my-1"
            onClick={onClose}
          >
            <X />
          </Button>
        )}
      </div>
    </Alert>
  );
}

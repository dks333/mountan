import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "./lib/cn.js";

const alertVariants = cva(
  "flex items-start gap-2.5 rounded-md px-3 py-2.5 text-sm wrap-anywhere whitespace-pre-wrap *:[svg]:mt-0.5 *:[svg]:size-4 *:[svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-muted *:[svg]:text-muted-foreground",
        good: "bg-good/10 text-good-ink selection:bg-good/20 *:[svg]:text-good",
        warn: "bg-warn/10 text-warn-ink selection:bg-warn/20 *:[svg]:text-warn",
        destructive:
          "bg-destructive/10 text-destructive-ink selection:bg-destructive/20 *:[svg]:text-destructive",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

const disc = "M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Z";

const glyphs = {
  default: `${disc}M7.1 7h1.8v4.5H7.1ZM8 4a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z`,
  good: `${disc}M7.1 11 4.2 8.1l1.2-1.2 1.7 1.7 3.6-3.6 1.2 1.2Z`,
  warn: "M6.7 1.9a1.5 1.5 0 0 1 2.6 0l5.6 10a1.5 1.5 0 0 1-1.3 2.2H2.4a1.5 1.5 0 0 1-1.3-2.2ZM7.1 5.4v4h1.8v-4ZM8 10.3a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z",
  destructive: `${disc}M7.1 4.3h1.8v4.6H7.1ZM8 9.9a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z`,
};

function Alert({
  className,
  variant,
  children,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      role={variant === "destructive" ? "alert" : undefined}
      data-slot="alert"
      data-variant={variant ?? "default"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <svg aria-hidden viewBox="0 0 16 16" fill="currentColor">
        <path fillRule="evenodd" d={glyphs[variant ?? "default"]} />
      </svg>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function AlertTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-medium", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle };

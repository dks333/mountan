import { Check, Copy } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { codeClasses } from "./lib/classes.js";
import { JsonText } from "./json-text.js";
import { cn } from "./lib/cn.js";
import { useCopy } from "./lib/use-copy.js";
import { ScrollArea } from "./scroll-area.js";
import { Button } from "./button.js";

function Code({ className, children, ...props }: ComponentProps<"pre">) {
  return (
    <ScrollArea
      label="Code"
      className={cn("rounded-md border bg-field", className)}
    >
      <pre data-slot="code" className={codeClasses} {...props}>
        {typeof children === "string" && /^[[{]/.test(children) ? (
          <JsonText text={children} />
        ) : (
          children
        )}
      </pre>
    </ScrollArea>
  );
}

function CodeBlock({
  text,
  children = text,
  className,
}: {
  text: string;
  children?: ReactNode;
  className?: string;
}) {
  const { result, copied, copy } = useCopy(text);

  return (
    <div data-slot="code-block" className={cn("min-w-0", className)}>
      <div className="relative">
        <Code className="max-h-96 [&_pre]:pr-11">
          <code>{children}</code>
        </Code>
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-1.5 right-1.5 bg-muted"
          aria-label={copied ? "Copied" : "Copy"}
          onClick={copy}
        >
          {copied ? <Check className="text-good" /> : <Copy />}
        </Button>
      </div>
      {result === "failed" && (
        <p role="status" className="mt-1 text-xs text-muted-foreground">
          Your browser blocked copying. Select the text instead.
        </p>
      )}
    </div>
  );
}

export { Code, CodeBlock };

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { JsonText } from "./json-text.js";
import { cn } from "./lib/cn.js";
import { editFor, lineAt, mistakeIn } from "./lib/json.js";
import { ScrollArea } from "./scroll-area.js";

const PAUSE = 400;

const shared = "block px-3 py-2 font-mono text-xs leading-5 whitespace-pre";

function JsonField<Value>({
  label,
  value,
  parse,
  onChange,
  className,
}: {
  label: string;
  value: Value;
  parse: (text: string) => Value;
  onChange: (value: Value) => void;
  className?: string;
}) {
  const written = JSON.stringify(value, null, 2);
  const [text, setText] = useState(written);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sent = useRef(written);
  const field = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number>(undefined);
  const leaves = useRef(false);
  const errorId = useId();
  const mistake = error ? mistakeIn(text) : null;
  const wrongLine = mistake && lineAt(text, mistake.at);

  useEffect(() => {
    if (written === sent.current) return;
    sent.current = written;
    clearTimeout(timer.current);
    setText(written);
    setError("");
  }, [written]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (caret.current === undefined) return;
    field.current?.setSelectionRange(caret.current, caret.current);
    caret.current = undefined;
  }, [text]);

  const apply = (next: string) => {
    clearTimeout(timer.current);
    try {
      const parsed = parse(next);
      setError("");
      const now = JSON.stringify(parsed, null, 2);
      if (now === sent.current) return;
      sent.current = now;
      onChange(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const change = (next: string) => {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      apply(next);
    }, PAUSE);
  };

  return (
    <div
      data-slot="json-field"
      className={cn(
        "overflow-hidden rounded-md border bg-field focus-within:border-ring has-aria-invalid:border-destructive",
        className,
      )}
    >
      <ScrollArea orientation="horizontal">
        <div className="flex min-w-full">
          <div
            aria-hidden="true"
            className="sticky left-0 z-1 shrink-0 border-r bg-field py-2 pr-2 pl-2.5 text-right font-mono text-xs leading-5 text-muted-foreground/60 select-none"
          >
            {text.split("\n").map((_, i) => (
              <div
                key={i}
                className={cn(i + 1 === wrongLine && "text-destructive")}
              >
                {i + 1}
              </div>
            ))}
          </div>
          <div className="relative grow">
            <pre aria-hidden="true" className={cn(shared, "min-h-9")}>
              <JsonText text={text} mistake={mistake} />
              {"\n"}
            </pre>
            <textarea
              ref={field}
              aria-label={label}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              wrap="off"
              className={cn(
                shared,
                "absolute inset-0 size-full resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none",
              )}
              value={text}
              onChange={(e) => {
                change(e.target.value);
              }}
              onBlur={() => {
                leaves.current = false;
                apply(text);
              }}
              onPaste={(e) => {
                const { selectionStart, selectionEnd } = e.currentTarget;
                if (selectionStart > 0 || selectionEnd < text.length) return;
                try {
                  const all = parse(e.clipboardData.getData("text/plain"));
                  e.preventDefault();
                  document.execCommand(
                    "insertText",
                    false,
                    JSON.stringify(all, null, 2),
                  );
                } catch {}
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  leaves.current = true;
                  return;
                }
                if (e.metaKey || e.ctrlKey || e.altKey) return;
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Tab" && leaves.current) return;
                if (e.key !== "Shift") leaves.current = false;
                const { selectionStart, selectionEnd } = e.currentTarget;
                const edit = editFor(
                  text,
                  selectionStart,
                  selectionEnd,
                  e.key,
                  e.shiftKey,
                );
                if (!edit) return;
                e.preventDefault();
                const { from, to, insert } = edit;
                if (from === to && !insert) {
                  e.currentTarget.setSelectionRange(edit.caret, edit.caret);
                  return;
                }
                caret.current = edit.caret;
                e.currentTarget.setSelectionRange(from, to);
                document.execCommand(
                  insert ? "insertText" : "delete",
                  false,
                  insert,
                );
              }}
            />
          </div>
        </div>
      </ScrollArea>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="border-t border-destructive/25 bg-destructive/8 px-3 py-2 text-xs wrap-anywhere text-destructive-ink"
        >
          {mistake && wrongLine
            ? `Line ${wrongLine}: ${mistake.message}`
            : error}
        </p>
      )}
    </div>
  );
}

export { JsonField };

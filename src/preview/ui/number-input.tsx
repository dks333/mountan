import { useState, type ComponentProps } from "react";
import { scalarFrom } from "./lib/cells.js";
import { cn } from "./lib/cn.js";

export function NumberInput({
  value,
  onChange,
  onKeyDown,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [last, setLast] = useState(value);
  const now = scalarFrom(text, 0);
  if (value !== last) {
    setLast(value);
    if (now !== value) setText(String(value));
  }

  const send = (next: string) => {
    setText(next);
    const number = scalarFrom(next, 0);
    if (typeof number === "number") onChange(number);
  };

  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      aria-invalid={now === undefined}
      title={now === undefined ? "This has to be a number" : undefined}
      className={cn("tabular-nums", className)}
      value={text}
      onChange={(e) => {
        send(e.target.value);
      }}
      onBlur={() => {
        setText(String(value));
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        const step = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (e.defaultPrevented || !step || typeof now !== "number") return;
        e.preventDefault();
        const next = now + step * (e.shiftKey ? 10 : 1);
        send(String(Number(next.toFixed(10))));
      }}
      {...props}
    />
  );
}

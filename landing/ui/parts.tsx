import { Message, useSession } from "mountan/react";
import { useState, type ReactNode } from "react";
import { Button } from "./button.js";

export function Stat({
  label,
  value,
  before,
}: {
  label: string;
  value: string;
  before?: string | undefined;
}) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-medium tracking-tight tabular-nums">
        {value}
        {before !== undefined && before !== value && (
          <span className="ml-2 text-sm font-normal tracking-normal text-muted-foreground">
            was {before}
          </span>
        )}
      </p>
    </div>
  );
}

export const Stats = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-x-12 gap-y-3">{children}</div>
);

export function Save({
  label,
  changed,
  tool,
  args,
  told,
  onReset,
  onSaved,
}: {
  label: string;
  changed: boolean;
  tool: string;
  args: Record<string, unknown>;
  told: string;
  onReset: () => void;
  onSaved: () => void;
}) {
  const { view } = useSession();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");

  const save = async () => {
    setBusy(true);
    try {
      await view.callTool(tool, args);
      onSaved();
      setSaid("Applied");
      await view.tellAgent(told);
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Message className="text-destructive" />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p role="status" className="mr-auto text-sm font-medium">
          {!changed && said}
        </p>
        {changed && (
          <Button variant="ghost" disabled={busy} onClick={onReset}>
            Reset
          </Button>
        )}
        <Button disabled={busy || !changed} onClick={() => void save()}>
          {label}
        </Button>
      </div>
    </>
  );
}

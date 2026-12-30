import { go, useAddress } from "./address.js";
import type { Look } from "./checks.js";
import { SURFACES } from "./surfaces.js";
import { Button } from "./ui/button.js";
import { cn } from "./ui/lib/cn.js";
import type { Checks } from "./use-checks.js";

function LookLink({ look }: { look: Look }) {
  const { on } = useAddress();
  const tool = SURFACES.find((s) => s.id === on);
  return (
    <Button
      variant="link"
      size="inline"
      onClick={() => {
        go({
          on: tool ? tool.id : null,
          state: look.state === "normal" ? null : look.state,
          theme: look.theme,
          w: String(look.width),
        });
      }}
    >
      {look.name || "normal"}
    </Button>
  );
}

export function Problems({ checks }: { checks: Checks }) {
  const findings = checks.findings.toSorted(
    (a, b) => Number(a.level !== "error") - Number(b.level !== "error"),
  );
  return (
    <section className="grid gap-3 text-sm wrap-anywhere">
      <h2
        aria-live="polite"
        className={findings.length ? "sr-only" : "text-muted-foreground"}
      >
        {checks.title}
      </h2>
      {findings.length > 0 && (
        <ul className="grid gap-3">
          {findings.map((f) => (
            <li key={f.id}>
              <span
                className={cn(
                  "font-medium",
                  f.level === "error" ? "text-destructive" : "text-warn",
                )}
              >
                {f.level === "error" ? "Error" : "Warning"}
              </span>{" "}
              {f.text}
              {"looks" in f && f.looks.length > 0 && (
                <span className="flex flex-wrap gap-x-2.5 text-muted-foreground">
                  See it:
                  {f.looks.map((look) => (
                    <LookLink key={look.name} look={look} />
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {checks.summary && (
        <p className="text-muted-foreground">{checks.summary}</p>
      )}
    </section>
  );
}

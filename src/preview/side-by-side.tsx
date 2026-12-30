import { useState } from "react";
import { Button } from "./ui/button.js";
import { CanvasFrame } from "./ui/canvas.js";
import { AppFrame } from "./app-frame.js";
import { useAddress } from "./address.js";
import type { App } from "./project.js";
import type { StateId, Surface } from "./surfaces.js";

export type Shown = {
  name: string;
  what: string;
  look: StateId;
  surface: Surface;
  width: number;
  open: () => void;
};

function One({
  app,
  shown: { name, what, look, surface, width, open },
}: {
  app: App;
  shown: Shown;
}) {
  const { theme } = useAddress();
  const [problem, setProblem] = useState("");
  return (
    <CanvasFrame
      style={{ background: surface.page[theme], width }}
      label={
        <>
          <Button variant="link" size="inline" onClick={open}>
            {name}
          </Button>
          <span className="min-w-0 truncate text-muted-foreground" title={what}>
            {what}
          </span>
        </>
      }
    >
      <AppFrame
        app={app}
        look={look}
        surface={surface}
        tell={(event) => {
          if (event.type === "failed") setProblem(event.message);
          if (event.type === "note" && event.note.bad)
            setProblem(`${event.note.kind}: ${event.note.text}`);
        }}
      />
      {problem && (
        <p role="alert" className="p-4 wrap-anywhere text-destructive">
          {problem}
        </p>
      )}
    </CanvasFrame>
  );
}

const COLUMNS = 3;

export function SideBySide({ app, all }: { app: App; all: Shown[] }) {
  return (
    <div
      className="grid items-start gap-x-20 gap-y-28"
      style={{
        gridTemplateColumns: `repeat(${Math.min(COLUMNS, all.length)}, max-content)`,
      }}
    >
      {all.map((shown) => (
        <One key={shown.name} app={app} shown={shown} />
      ))}
    </div>
  );
}

import { pickState, pickTool, go, useAddress } from "./address.js";
import { exampleOf, useEdition, type App } from "./project.js";
import { STATES, SURFACES, type Surface } from "./surfaces.js";
import { inTextClasses } from "./ui/lib/classes.js";
import { Picker, type Choice } from "./ui/picker.js";
import { Tooltip } from "./ui/tooltip.js";

const TOOLS: Choice[][] = [
  SURFACES.map(({ id, name }) => ({ value: id, label: name })),
  [{ value: "all", label: "Every tool" }],
];

const EXAMPLE = "example ";

const choicesFor = (names: string[]): Choice[][] => [
  names.length
    ? names.map((name) => ({ value: EXAMPLE + name, label: name }))
    : [{ value: "normal", label: "Normal" }],
  STATES.filter(({ id }) => id !== "normal").map(({ id, name }) => ({
    value: id,
    label: name,
  })),
  [{ value: "all", label: "Every state" }],
];

function DataPicker({ app }: { app: App }) {
  useEdition();
  const { state } = useAddress();
  const names = Object.keys(app.examples);
  return (
    <Picker
      label="Show"
      className={inTextClasses}
      groups={choicesFor(names)}
      value={
        state === "normal" && names.length
          ? EXAMPLE + exampleOf(app).name
          : state
      }
      onPick={(next) => {
        if (!next.startsWith(EXAMPLE)) {
          pickState(next);
          return;
        }
        const name = next.slice(EXAMPLE.length);
        go({ x: name === names[0] ? null : name, state: null });
      }}
    />
  );
}

export function ViewTitle({
  app,
  surface,
}: {
  app: App;
  surface: Surface | null;
}) {
  const { on } = useAddress();
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xl font-medium tracking-[-0.02em] max-[1080px]:text-lg">
      <h1 className="min-w-0 truncate">{app.title}</h1>
      <span className="text-muted-foreground">with</span>
      <DataPicker app={app} />
      <span className="text-muted-foreground">in</span>
      <Picker
        label="Tool"
        className={inTextClasses}
        groups={TOOLS}
        value={surface?.id ?? on}
        onPick={pickTool}
        wrap={(trigger) =>
          surface ? (
            <Tooltip content={surface.known}>{trigger}</Tooltip>
          ) : (
            trigger
          )
        }
      />
    </div>
  );
}

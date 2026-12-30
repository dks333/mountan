import { act, messageOf, type App } from "./project.js";
import { Button } from "./ui/button.js";
import { Tooltip } from "./ui/tooltip.js";
import { useAction } from "./use-action.js";

export function AppPath({
  app,
  onError,
}: {
  app: App;
  onError: (title: string, text: string) => void;
}) {
  const open = useAction(async () => {
    try {
      await act({ do: "file", app: app.name });
    } catch (e) {
      onError("The file did not open", messageOf(e));
    }
    return undefined;
  });
  return (
    <div className="flex min-w-0 grow basis-44 items-center">
      <Tooltip content="Open in your editor">
        <Button
          variant="link"
          size="inline"
          className="min-w-0 shrink font-mono text-xs font-normal"
          disabled={open.busy}
          onClick={() => {
            open.start();
          }}
        >
          <span className="truncate pb-0.5">
            {app.file.split(/[\\/]/).at(-1)}
          </span>
        </Button>
      </Tooltip>
    </div>
  );
}

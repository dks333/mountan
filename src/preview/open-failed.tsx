import { reopen } from "./address.js";
import { Button } from "./ui/button.js";

export function OpenFailed({ message }: { message: string }) {
  return (
    <div data-slot="open-failed" className="grid gap-1.5 p-6 wrap-anywhere">
      <h2 className="text-lg font-medium">The app did not open</h2>
      <p role="alert">{message}</p>
      <Button
        variant="secondary"
        className="mt-3 justify-self-start"
        onClick={reopen}
      >
        Try again
      </Button>
    </div>
  );
}

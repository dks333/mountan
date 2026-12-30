import { useState } from "react";
import { messageOf } from "./project.js";

export function useAction<Args extends unknown[]>(
  run: (...args: Args) => Promise<string | undefined>,
) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string>();
  const [error, setError] = useState<string>();

  const start = async (...args: Args) => {
    setBusy(true);
    setSaid(undefined);
    setError(undefined);
    try {
      setSaid(await run(...args));
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };

  return { busy, said, error, start: (...args: Args) => void start(...args) };
}

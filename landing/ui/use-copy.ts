import { useEffect, useRef, useState } from "react";

export function useCopy(text: string, shown: number) {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const copy = () => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(text);
        setResult("copied");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setResult("idle");
        }, shown);
      } catch {
        clearTimeout(timer.current);
        setResult("failed");
      }
    })();
  };

  return { result, copied: result === "copied", copy };
}

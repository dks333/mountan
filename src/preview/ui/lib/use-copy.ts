import { useEffect, useState } from "react";

export function useCopy(text: string, shown = 1600) {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  const copied = result === "copied";

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setResult("idle");
    }, shown);
    return () => {
      clearTimeout(timer);
    };
  }, [copied, shown]);

  const copy = () => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(text);
        setResult("copied");
      } catch {
        setResult("failed");
      }
    })();
  };

  return { result, copied, copy };
}

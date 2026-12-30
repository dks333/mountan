import { useEffect, useState } from "react";

export function useTurn(every: number, running = true) {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (!running) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setTurn((now) => now + 1);
    }, every);
    return () => {
      clearInterval(timer);
    };
  }, [every, running]);

  return turn;
}

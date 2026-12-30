import { useEffect, useRef, useState } from "react";

export function useSeen<Element extends HTMLElement>(
  margin = "-15%",
  once = false,
) {
  const ref = useRef<Element>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        setSeen(entry.isIntersecting);
        if (once && entry.isIntersecting) watch.disconnect();
      },
      { rootMargin: `${margin} 0px` },
    );
    watch.observe(ref.current);
    return () => {
      watch.disconnect();
    };
  }, [margin, once]);

  return { ref, seen };
}

import { useLayoutEffect, useRef, useState } from "react";

export function useWidth<Box extends HTMLElement>(first = 0) {
  const ref = useRef<Box>(null);
  const [width, setWidth] = useState(first);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      setWidth(element.clientWidth || first);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [first]);

  return { ref, width };
}

import { useCallback, useLayoutEffect, useRef } from "react";

type Drag = {
  move: (event: PointerEvent) => void;
  drop: (event: PointerEvent) => void;
  end?: () => void;
  cancel?: () => void;
};

export function useDrag(on: Drag) {
  const latest = useRef(on);

  useLayoutEffect(() => {
    latest.current = on;
  });

  return useCallback(() => {
    const listening = new AbortController();
    const { signal } = listening;

    const end = () => {
      listening.abort();
      latest.current.end?.();
    };

    addEventListener(
      "pointermove",
      (event) => {
        latest.current.move(event);
      },
      { signal },
    );
    addEventListener(
      "pointerup",
      (event) => {
        latest.current.drop(event);
        end();
      },
      { signal },
    );

    const cancel = () => {
      latest.current.cancel?.();
      end();
    };

    addEventListener("pointercancel", cancel, { signal });
    addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") cancel();
      },
      { signal },
    );
  }, []);
}

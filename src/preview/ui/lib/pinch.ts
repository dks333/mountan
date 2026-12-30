type Pinch = UIEvent & { scale: number; clientX: number; clientY: number };

export function onPinch(
  on: EventTarget,
  zoom: (
    by: WheelEventInit & { ctrlKey: true; target: EventTarget | null },
  ) => void,
) {
  let last = 1;

  const start = (e: Event) => {
    e.preventDefault();
    last = 1;
  };

  const change = (e: Event) => {
    e.preventDefault();
    const { scale, clientX, clientY, target } = e as Pinch;
    zoom({
      ctrlKey: true,
      deltaY: -100 * Math.log(scale / last),
      clientX,
      clientY,
      cancelable: true,
      target,
    });
    last = scale;
  };

  on.addEventListener("gesturestart", start);
  on.addEventListener("gesturechange", change);
  return () => {
    on.removeEventListener("gesturestart", start);
    on.removeEventListener("gesturechange", change);
  };
}

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useDrag } from "./use-drag.js";

const STEPS: Readonly<Record<string, number>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageUp: 10,
  PageDown: -10,
  Home: -Infinity,
  End: Infinity,
};

export type ThresholdProps = {
  className?: string;
  label: string;
  value: number;
  valueText?: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
};

export function useThreshold(
  {
    label,
    value,
    valueText = String(value),
    min,
    max,
    step = 1,
    disabled = false,
    onValueChange,
  }: ThresholdProps,
  orientation: "horizontal" | "vertical",
  valueAt: (client: number) => number,
  hold: (on: boolean) => void,
) {
  const offset = useRef(0);
  const before = useRef(value);
  const [byPointer, setByPointer] = useState(false);
  const upright = orientation === "vertical";

  const put = (wanted: number) => {
    const inside = Math.min(max, Math.max(min, wanted));
    const most = Math.floor((max - min) / step + 1e-9);
    const steps = Math.min(most, Math.round((inside - min) / step));
    const next = +(min + steps * step).toFixed(6);
    if (next !== value) onValueChange(next);
  };

  const drag = (event: { clientX: number; clientY: number }) => {
    put(valueAt((upright ? event.clientY : event.clientX) - offset.current));
  };

  const follow = useDrag({
    move: drag,
    drop: drag,
    end: () => {
      hold(false);
    },
    cancel: () => {
      if (before.current !== value) onValueChange(before.current);
    },
  });

  return {
    role: "slider",
    tabIndex: disabled ? -1 : 0,
    "aria-label": label,
    "aria-orientation": orientation,
    "aria-valuenow": value,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuetext": valueText,
    "aria-disabled": disabled || undefined,
    "data-by-pointer": byPointer || undefined,
    onBlur: () => {
      setByPointer(false);
    },
    onKeyDown: (event: KeyboardEvent) => {
      setByPointer(false);
      const steps = STEPS[event.key];
      if (!steps || disabled) return;
      event.preventDefault();
      put(value + steps * step);
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || disabled) return;
      event.preventDefault();
      event.stopPropagation();
      setByPointer(true);
      event.currentTarget.focus({ preventScroll: true });
      const box = event.currentTarget.getBoundingClientRect();
      offset.current = upright
        ? event.clientY - (box.top + box.height / 2)
        : event.clientX - (box.left + box.width / 2);
      before.current = value;
      hold(true);
      follow();
    },
  } as const;
}

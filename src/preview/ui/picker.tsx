import type { ReactElement } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select.js";

type Choice = { value: string; label: string };

function Picker({
  label,
  groups,
  value,
  className,
  wrap = (trigger) => trigger,
  onPick,
}: {
  label: string;
  groups: Choice[][];
  value: string;
  className?: string;
  wrap?: (trigger: ReactElement) => ReactElement;
  onPick: (value: string) => void;
}) {
  return (
    <Select
      items={groups.flat()}
      value={value}
      onValueChange={(next) => {
        if (next) onPick(next);
      }}
    >
      {wrap(
        <SelectTrigger aria-label={label} className={className}>
          <SelectValue />
        </SelectTrigger>,
      )}
      <SelectContent>
        {groups.map((items) => (
          <SelectGroup key={items[0]?.value}>
            {items.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

export { Picker, type Choice };

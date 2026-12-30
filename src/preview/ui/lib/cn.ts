import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: { classGroups: { shadow: [{ shadow: ["overlay"] }] } },
});

export const cn = (...classes: ClassValue[]) => merge(clsx(classes));

export type Styled<Props> = Omit<Props, "className"> & {
  className?: string | undefined;
};

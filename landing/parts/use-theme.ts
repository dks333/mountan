import { useSyncExternalStore } from "react";

function watch(changed: () => void) {
  const page = new MutationObserver(changed);
  page.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => page.disconnect();
}

const read = () =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export const useTheme = () =>
  useSyncExternalStore<"light" | "dark">(watch, read, () => "light");

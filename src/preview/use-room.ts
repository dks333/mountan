import { useSyncExternalStore } from "react";

const TREE = 1080;
const DETAILS = 760;

const subscribe = (listener: () => void) => {
  addEventListener("resize", listener);
  return () => {
    removeEventListener("resize", listener);
  };
};

export function useRoom() {
  const width = useSyncExternalStore(subscribe, () => innerWidth);
  return {
    tree: width >= TREE,
    details: width >= DETAILS,
  };
}

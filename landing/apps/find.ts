import apps from "virtual:apps";
import type { rooms } from "./rooms.js";

export type LandingApp = (typeof apps)[number] & { prompt: string };

const known: LandingApp[] = apps.map((found) => ({
  ...found,
  prompt: Object.values(found.examples)[0].prompt ?? "",
}));

export function app(name: keyof typeof rooms) {
  const found = known.find((other) => other.name === name);
  if (!found) throw new Error(`There is no app called ${name}.`);
  return found;
}

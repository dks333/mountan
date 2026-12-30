import type { LoadedApp, View } from "../apps/load.js";
import type { Finding } from "./schemas.js";

const VIEW_LIMIT = 4 * 1024 * 1024;
const RESULT_LIMIT = 60 * 1024;

const sizeOf = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length;

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function adviseOnSize({ html, parts }: View): Finding[] {
  if (html.length < VIEW_LIMIT) return [];
  const largest = parts
    .slice(0, 3)
    .map(({ name, bytes }) => `${name} ${megabytes(bytes)}`);
  return [
    {
      id: "heavy",
      level: "warn",
      text: `The view is ${megabytes(html.length)}, so it opens slowly. Largest parts: ${largest.join(", ")}`,
    },
  ];
}

function adviseOnData({ examples }: LoadedApp): Finding[] {
  const all = Object.values(examples);
  if (!all.some((example) => example.data))
    return [
      {
        id: "examples",
        level: "warn",
        text: "No sample data, so there is nothing to show here. Add an example with the structuredContent that your tool returns",
      },
    ];
  const largest = Math.max(...all.map(({ data = {} }) => sizeOf(data)));
  if (largest <= RESULT_LIMIT) return [];
  return [
    {
      id: "size",
      level: "warn",
      text: `An example has ${Math.round(largest / 1024)} KB of data. Microsoft 365 Copilot drops results above 64 KB, and Claude drops them above about 150,000 characters. Return fewer rows, or only the fields that the view shows`,
    },
  ];
}

export const adviseOn = (app: LoadedApp): Finding[] => [
  ...adviseOnData(app),
  ...(app.view ? adviseOnSize(app.view) : []),
];

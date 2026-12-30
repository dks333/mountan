import { z } from "zod";
import type { AppDefinition } from "../define.js";

const record = z.record(z.string(), z.unknown());

const domain = z
  .string()
  .regex(
    /^(https|wss):\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*(:\d+)?$/i,
    "Use https:// or wss:// and a domain, without a path, e.g. https://cdn.example.com",
  );

export const exampleSchema = z.strictObject({
  prompt: z.string().optional(),
  args: record.optional(),
  data: record.optional(),
  answers: z.record(z.string(), record).optional(),
});

export const appSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  tool: z
    .string()
    .regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,127}$/, "Use the tool's exact name"),
  csp: z
    .strictObject({
      connectDomains: z.array(domain).max(32).optional(),
      resourceDomains: z.array(domain).max(32).optional(),
    })
    .optional(),
  skeleton: z.boolean().optional(),
  examples: z.record(z.string(), exampleSchema).default({}),
});

export type App = z.infer<typeof appSchema>;

export type Example = App["examples"][string];

export function parseApp(name: string, app: unknown): App {
  const parsed = appSchema.safeParse(app);
  if (parsed.success) return parsed.data;
  throw new Error(
    parsed.error.issues
      .map((issue) => `${[name, ...issue.path].join(".")}: ${issue.message}`)
      .join("\n"),
  );
}

type Fits = AppDefinition extends z.input<typeof appSchema> ? true : never;

export const definitionFits: Fits = true;

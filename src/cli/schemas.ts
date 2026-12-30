import { z } from "zod";
import { exampleSchema } from "../apps/schema.js";
import { AGENT_IDS } from "./agents.js";

const app = z.string();
const values = z.record(z.string(), z.unknown());

const CONTROLS = /[^\P{Cc}\n\t]/gu;

const printable = z
  .string()
  .transform((text) => text.replace(CONTROLS, "").slice(0, 500));

const findingSchema = z.object({
  id: z.string(),
  text: printable,
  level: z.enum(["error", "warn"]),
});

export type Finding = z.infer<typeof findingSchema>;

const reportSchema = z.object({
  app,
  findings: z.array(findingSchema.extend({ where: printable })),
  states: z.number().int(),
});

export type Report = z.infer<typeof reportSchema>;

const example = exampleSchema.omit({ prompt: true });

export const agentSchema = z.object({ agent: z.enum(AGENT_IDS) });

export const sendSchema = agentSchema.extend({
  app,
  text: z.string().trim().min(1, "Write a message first").max(4000),
  example,
});

export const rpcSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().optional(),
  params: values.optional(),
});

export const taskSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("file"), app }),
  z.object({
    do: z.literal("example"),
    app,
    name: z.string().min(1),
    example,
  }),
  reportSchema.extend({ do: z.literal("report") }),
  z.object({
    do: z.literal("log"),
    app,
    text: printable,
  }),
]);

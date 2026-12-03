import { z } from "zod";
import { toYen } from "./money";

export const importRequestSchema = z.strictObject({
  source: z.string().min(1).max(64),
  event_id: z.string().min(1).max(128),
  amount_yen: z.number().int().safe().transform(toYen),
  description: z.string().max(200).default(""),
});

export type ImportRequest = z.output<typeof importRequestSchema>;

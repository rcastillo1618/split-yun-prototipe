import { z } from "zod";
import { METHOD_TYPES } from "./types";

export const PayLegSchema = z.object({
  type: z.enum(METHOD_TYPES as [string, ...string[]]),
  amountMinor: z.number().int().positive(),
});

export const PayRequestSchema = z.object({
  legs: z.array(PayLegSchema).min(1).max(3),
});

export type PayRequest = z.infer<typeof PayRequestSchema>;

export function legsSumMinor(legs: { amountMinor: number }[]): number {
  return legs.reduce((sum, leg) => sum + leg.amountMinor, 0);
}

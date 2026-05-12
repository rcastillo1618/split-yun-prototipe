import { describe, it, expect } from "vitest";
import { PayRequestSchema, legsSumMinor } from "@/lib/validation";

describe("PayRequestSchema", () => {
  it("accepts a valid 2-leg request", () => {
    const r = PayRequestSchema.safeParse({
      legs: [
        { type: "card", amountMinor: 70_000 },
        { type: "bank_transfer", amountMinor: 50_000 },
      ],
    });
    expect(r.success).toBe(true);
  });

  it("rejects empty legs", () => {
    const r = PayRequestSchema.safeParse({ legs: [] });
    expect(r.success).toBe(false);
  });

  it("rejects more than 3 legs", () => {
    const r = PayRequestSchema.safeParse({
      legs: [
        { type: "card", amountMinor: 1 },
        { type: "card", amountMinor: 1 },
        { type: "card", amountMinor: 1 },
        { type: "card", amountMinor: 1 },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("rejects negative amounts", () => {
    const r = PayRequestSchema.safeParse({ legs: [{ type: "card", amountMinor: -1 }] });
    expect(r.success).toBe(false);
  });

  it("rejects unknown method types", () => {
    const r = PayRequestSchema.safeParse({ legs: [{ type: "crypto", amountMinor: 100 }] });
    expect(r.success).toBe(false);
  });
});

describe("legsSumMinor", () => {
  it("sums amounts correctly", () => {
    expect(legsSumMinor([{ amountMinor: 70_000 }, { amountMinor: 50_000 }])).toBe(120_000);
  });

  it("returns 0 for empty array", () => {
    expect(legsSumMinor([])).toBe(0);
  });
});

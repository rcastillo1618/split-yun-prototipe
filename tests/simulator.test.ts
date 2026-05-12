import { describe, it, expect } from "vitest";
import { authorize, wouldAuthorize } from "@/lib/simulator";

describe("authorize", () => {
  it("declines a card leg over the 1,000 MAD cap", () => {
    const result = authorize("ord_x", 0, "card", 100_001);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/Insufficient card balance/);
  });

  it("authorizes a card leg at exactly the cap", () => {
    const result = authorize("ord_x", 0, "card", 100_000);
    expect(result.ok).toBe(true);
  });

  it("is deterministic across calls with the same key", () => {
    const a = authorize("ord_alpha", 1, "bank_transfer", 50_000);
    const b = authorize("ord_alpha", 1, "bank_transfer", 50_000);
    expect(a.ok).toBe(b.ok);
  });

  it("declines wallet legs on multiples of 7 MAD", () => {
    const result = authorize("ord_x", 0, "wallet", 7_00);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/Wallet provider timeout/);
  });

  it("authorizes wallet legs not divisible by 7", () => {
    const result = authorize("ord_x", 0, "wallet", 10_00);
    expect(result.ok).toBe(true);
  });

  it("authorizes cash_voucher with a production note", () => {
    const result = authorize("ord_x", 0, "cash_voucher", 100_00);
    expect(result.ok).toBe(true);
    expect(result.note).toMatch(/Cash voucher/);
  });
});

describe("wouldAuthorize (side-effect-free predicate)", () => {
  it("agrees with authorize on predictable card rules", () => {
    expect(wouldAuthorize("card", 50_000).ok).toBe(true);
    expect(wouldAuthorize("card", 100_001).ok).toBe(false);
  });

  it("agrees with authorize on the wallet multiples-of-7 rule", () => {
    expect(wouldAuthorize("wallet", 7_00).ok).toBe(false);
    expect(wouldAuthorize("wallet", 10_00).ok).toBe(true);
  });

  it("is conservatively optimistic about bank_transfer (no order context)", () => {
    expect(wouldAuthorize("bank_transfer", 50_000).ok).toBe(true);
  });
});

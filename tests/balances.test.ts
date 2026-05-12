import { describe, it, expect } from "vitest";
import { recommendSplit } from "@/lib/balances";
import { legsSumMinor } from "@/lib/validation";

describe("recommendSplit", () => {
  it("returns card-only when total fits on the card", () => {
    const rec = recommendSplit(50_000);
    expect(rec?.legs).toEqual([{ type: "card", amountMinor: 50_000 }]);
  });

  it("returns card + wallet for the canonical Souk 1,200 MAD order", () => {
    const rec = recommendSplit(120_000);
    expect(rec).not.toBeNull();
    expect(rec!.legs.length).toBe(2);
    expect(rec!.legs[0].type).toBe("card");
    expect(rec!.legs[1].type).toBe("wallet");
    expect(legsSumMinor(rec!.legs)).toBe(120_000);
  });

  it("falls back to card + wallet + bank_transfer when card+wallet can't cover the total", () => {
    const rec = recommendSplit(250_000);
    expect(rec).not.toBeNull();
    expect(rec!.legs.map((l) => l.type)).toEqual(["card", "wallet", "bank_transfer"]);
    expect(legsSumMinor(rec!.legs)).toBe(250_000);
  });

  it("avoids producing wallet legs that are multiples of 7 MAD", () => {
    const rec = recommendSplit(75_000 + 7_00);
    expect(rec).not.toBeNull();
    const wallet = rec!.legs.find((l) => l.type === "wallet");
    if (wallet) {
      const major = Math.floor(wallet.amountMinor / 100);
      expect(major % 7).not.toBe(0);
    }
  });

  it("always sums to the requested total", () => {
    for (const total of [30_000, 80_000, 120_000, 175_000, 250_000, 500_000]) {
      const rec = recommendSplit(total);
      if (rec) expect(legsSumMinor(rec.legs)).toBe(total);
    }
  });
});

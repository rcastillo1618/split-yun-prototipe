import { describe, it, expect, beforeEach } from "vitest";
import { attemptPayment, voidLegPayment } from "@/lib/payments";
import { resetOrdersStore, getOrder } from "@/lib/orders-store";

beforeEach(() => {
  resetOrdersStore();
});

describe("attemptPayment — happy paths", () => {
  it("captures every leg when authorization succeeds across methods", () => {
    const r = attemptPayment("ord_pending_souk_classic", [
      { type: "card", amountMinor: 70_000 },
      { type: "bank_transfer", amountMinor: 50_000 },
    ]);
    expect(r.kind).toBe("success");
    if (r.kind !== "success") return;
    expect(r.order.status).toBe("paid");
    expect(r.order.paidAt).toBeDefined();
    expect(r.order.legs).toHaveLength(2);
    expect(r.order.legs.every((l) => l.status === "captured")).toBe(true);
  });

  it("captures a single-method order", () => {
    const r = attemptPayment("ord_pending_small", [{ type: "card", amountMinor: 40_000 }]);
    expect(r.kind).toBe("success");
  });
});

describe("attemptPayment — allocation rules", () => {
  it("rejects under-allocation and leaves the order untouched", () => {
    const r = attemptPayment("ord_pending_souk_classic", [
      { type: "card", amountMinor: 70_000 },
      { type: "bank_transfer", amountMinor: 40_000 },
    ]);
    expect(r.kind).toBe("amount-mismatch");
    if (r.kind !== "amount-mismatch") return;
    expect(r.expectedMinor).toBe(120_000);
    expect(r.gotMinor).toBe(110_000);
    expect(getOrder("ord_pending_souk_classic")!.status).toBe("pending");
  });

  it("rejects over-allocation", () => {
    const r = attemptPayment("ord_pending_souk_classic", [
      { type: "card", amountMinor: 70_000 },
      { type: "bank_transfer", amountMinor: 60_000 },
    ]);
    expect(r.kind).toBe("amount-mismatch");
  });
});

describe("attemptPayment — partial-failure semantics", () => {
  it("marks the order failed and leaves successful legs as orphaned authorizations", () => {
    const r = attemptPayment("ord_pending_high", [
      { type: "card", amountMinor: 110_000 },
      { type: "bank_transfer", amountMinor: 140_000 },
    ]);
    expect(r.kind).toBe("failed");
    if (r.kind !== "failed") return;
    expect(r.order.status).toBe("failed");
    expect(r.order.legs[0].status).toBe("failed");
    expect(r.order.legs[0].failureReason).toMatch(/Insufficient card balance/);
    expect(r.order.legs[1].status).toBe("authorized");
    expect(r.firstFailureReason).toMatch(/^Card leg failed/);
  });
});

describe("attemptPayment — guards", () => {
  it("returns not-found for unknown order", () => {
    const r = attemptPayment("ord_does_not_exist", [{ type: "card", amountMinor: 100 }]);
    expect(r.kind).toBe("not-found");
  });

  it("refuses to pay an already-paid order", () => {
    attemptPayment("ord_pending_souk_classic", [
      { type: "card", amountMinor: 70_000 },
      { type: "bank_transfer", amountMinor: 50_000 },
    ]);
    const r = attemptPayment("ord_pending_souk_classic", [
      { type: "card", amountMinor: 70_000 },
      { type: "bank_transfer", amountMinor: 50_000 },
    ]);
    expect(r.kind).toBe("already-paid");
  });
});

describe("voidLegPayment", () => {
  it("voids an orphaned authorized leg", () => {
    const order = getOrder("ord_failed_card")!;
    const authorizedLeg = order.legs.find((l) => l.status === "authorized")!;
    const r = voidLegPayment("ord_failed_card", authorizedLeg.id);
    expect(r.kind).toBe("voided");
    if (r.kind !== "voided") return;
    const updated = r.order.legs.find((l) => l.id === authorizedLeg.id)!;
    expect(updated.status).toBe("voided");
    expect(updated.note).toMatch(/Voided by merchant/);
  });

  it("refuses to void a captured leg", () => {
    const order = getOrder("ord_paid_classic")!;
    const captured = order.legs.find((l) => l.status === "captured")!;
    const r = voidLegPayment("ord_paid_classic", captured.id);
    expect(r.kind).toBe("invalid-state");
    if (r.kind !== "invalid-state") return;
    expect(r.currentStatus).toBe("captured");
  });

  it("refuses to void a failed leg", () => {
    const order = getOrder("ord_failed_card")!;
    const failed = order.legs.find((l) => l.status === "failed")!;
    const r = voidLegPayment("ord_failed_card", failed.id);
    expect(r.kind).toBe("invalid-state");
  });

  it("returns leg-not-found for unknown leg id", () => {
    const r = voidLegPayment("ord_failed_card", "leg_nope");
    expect(r.kind).toBe("leg-not-found");
  });

  it("returns order-not-found for unknown order", () => {
    const r = voidLegPayment("ord_nope", "leg_nope");
    expect(r.kind).toBe("order-not-found");
  });
});

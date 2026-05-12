import type { Order, PaymentLeg, PayRequestLeg, MethodType } from "./types";
import { getOrder, saveOrder } from "./orders-store";
import { authorize } from "./simulator";
import { legsSumMinor } from "./validation";

export type AttemptPaymentResult =
  | { kind: "success"; order: Order }
  | { kind: "failed"; order: Order; firstFailureReason: string }
  | { kind: "amount-mismatch"; expectedMinor: number; gotMinor: number }
  | { kind: "not-found" }
  | { kind: "already-paid"; order: Order };

function newLegId(): string {
  return `leg_${Math.random().toString(36).slice(2, 10)}`;
}

function humanizeMethod(type: MethodType): string {
  const s = type.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function attemptPayment(orderId: string, legs: PayRequestLeg[]): AttemptPaymentResult {
  const order = getOrder(orderId);
  if (!order) return { kind: "not-found" };
  if (order.status === "paid") return { kind: "already-paid", order };

  const sum = legsSumMinor(legs);
  if (sum !== order.totalMinor) {
    return { kind: "amount-mismatch", expectedMinor: order.totalMinor, gotMinor: sum };
  }

  const newLegs: PaymentLeg[] = [];
  let firstFailureReason: string | undefined;

  for (let i = 0; i < legs.length; i++) {
    const reqLeg = legs[i];
    const result = authorize(order.id, i, reqLeg.type as MethodType, reqLeg.amountMinor);
    newLegs.push({
      id: newLegId(),
      type: reqLeg.type as MethodType,
      amountMinor: reqLeg.amountMinor,
      status: result.ok ? "authorized" : "failed",
      failureReason: result.ok ? undefined : result.reason,
      note: result.note,
      attemptedAt: new Date().toISOString(),
    });
    if (!result.ok && !firstFailureReason) {
      firstFailureReason = `${humanizeMethod(reqLeg.type as MethodType)} leg failed: ${result.reason}`;
    }
  }

  if (firstFailureReason) {
    order.legs = newLegs;
    order.status = "failed";
    order.failureReason = firstFailureReason;
    saveOrder(order);
    return { kind: "failed", order, firstFailureReason };
  }

  for (const leg of newLegs) leg.status = "captured";
  order.legs = newLegs;
  order.status = "paid";
  order.paidAt = new Date().toISOString();
  order.failureReason = undefined;
  saveOrder(order);
  return { kind: "success", order };
}

export type VoidLegResult =
  | { kind: "voided"; order: Order }
  | { kind: "order-not-found" }
  | { kind: "leg-not-found" }
  | { kind: "invalid-state"; currentStatus: PaymentLeg["status"] };

export function voidLegPayment(orderId: string, legId: string): VoidLegResult {
  const order = getOrder(orderId);
  if (!order) return { kind: "order-not-found" };
  const leg = order.legs.find((l) => l.id === legId);
  if (!leg) return { kind: "leg-not-found" };
  if (leg.status !== "authorized") {
    return { kind: "invalid-state", currentStatus: leg.status };
  }
  leg.status = "voided";
  leg.note = "Voided by merchant (other leg failed; cleaning up authorization hold)";
  saveOrder(order);
  return { kind: "voided", order };
}

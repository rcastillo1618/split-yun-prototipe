import type { MethodType } from "./types";

export interface AuthResult {
  ok: boolean;
  reason?: string;
  note?: string;
}

export interface AuthPredicate {
  ok: boolean;
  reason?: string;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function wouldAuthorize(type: MethodType, amountMinor: number): AuthPredicate {
  if (type === "card") {
    if (amountMinor > 100_000) {
      return { ok: false, reason: "Insufficient card balance (cap is 1,000.00 MAD on Souk test cards)" };
    }
    return { ok: true };
  }
  if (type === "wallet") {
    const major = Math.floor(amountMinor / 100);
    if (major > 0 && major % 7 === 0) {
      return { ok: false, reason: "Wallet provider timeout" };
    }
    return { ok: true };
  }
  return { ok: true };
}

export function authorize(
  orderId: string,
  legIndex: number,
  type: MethodType,
  amountMinor: number,
): AuthResult {
  if (type === "bank_transfer") {
    const key = `${orderId}:${legIndex}:${type}:${amountMinor}`;
    if (hashString(key) % 4 === 0) {
      return { ok: false, reason: "Bank transfer rejected by issuing bank" };
    }
    return { ok: true };
  }
  if (type === "cash_voucher") {
    return { ok: true, note: "Cash voucher: in production, leg stays pending until the customer pays at a kiosk." };
  }
  return wouldAuthorize(type, amountMinor);
}

export function describeRules(type: MethodType): string {
  switch (type) {
    case "card":
      return "Fails if amount > 1,000.00 MAD";
    case "bank_transfer":
      return "Fails ~25% of the time (deterministic by order+leg)";
    case "wallet":
      return "Fails if amount in MAD is a multiple of 7";
    case "cash_voucher":
      return "Always authorizes (would stay pending in prod)";
  }
}

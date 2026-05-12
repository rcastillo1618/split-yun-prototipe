export type Currency = "MAD";

export type MethodType = "card" | "bank_transfer" | "wallet" | "cash_voucher";

export const METHOD_TYPES: MethodType[] = ["card", "bank_transfer", "wallet", "cash_voucher"];

export const METHOD_LABEL: Record<MethodType, string> = {
  card: "Card",
  bank_transfer: "Bank transfer",
  wallet: "Digital wallet",
  cash_voucher: "Cash voucher",
};

export type OrderStatus = "pending" | "paid" | "failed";

export type LegStatus = "pending" | "authorized" | "captured" | "failed" | "voided";

export interface PaymentLeg {
  id: string;
  type: MethodType;
  amountMinor: number;
  status: LegStatus;
  failureReason?: string;
  attemptedAt?: string;
  note?: string;
}

export interface Order {
  id: string;
  description: string;
  totalMinor: number;
  currency: Currency;
  status: OrderStatus;
  legs: PaymentLeg[];
  createdAt: string;
  paidAt?: string;
  failureReason?: string;
}

export interface PayRequestLeg {
  type: MethodType;
  amountMinor: number;
}

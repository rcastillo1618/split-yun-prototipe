import type { MethodType } from "@/lib/types";

const ICON: Record<MethodType, string> = {
  card: "💳",
  bank_transfer: "🏦",
  wallet: "📱",
  cash_voucher: "🧾",
};

export function MethodIcon({ type }: { type: MethodType }) {
  return <span aria-hidden className="text-lg leading-none">{ICON[type]}</span>;
}

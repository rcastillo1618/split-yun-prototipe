import type { OrderStatus, LegStatus } from "@/lib/types";

const STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200",
  authorized: "bg-blue-100 text-blue-800 ring-blue-200",
  captured: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  paid: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  failed: "bg-rose-100 text-rose-800 ring-rose-200",
  voided: "bg-stone-200 text-stone-700 ring-stone-300",
};

export function StatusBadge({ status }: { status: OrderStatus | LegStatus }) {
  const style = STYLES[status] ?? "bg-stone-100 text-stone-700 ring-stone-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium uppercase tracking-wide ring-1 ring-inset ${style}`}
    >
      {status}
    </span>
  );
}

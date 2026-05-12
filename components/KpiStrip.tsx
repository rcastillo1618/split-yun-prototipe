import type { Order } from "@/lib/types";
import { formatMoney } from "@/lib/money";

function Kpi({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: string; tone?: "default" | "good" | "bad" | "split" }) {
  const toneClass =
    tone === "good"
      ? "border-emerald-200 bg-emerald-50"
      : tone === "bad"
        ? "border-rose-200 bg-rose-50"
        : tone === "split"
          ? "border-souk-100 bg-souk-50"
          : "border-stone-200 bg-white";
  return (
    <div className={`rounded-xl border p-4 shadow-sm ${toneClass}`}>
      <p className="text-xs font-medium uppercase tracking-wider text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

export function KpiStrip({ orders }: { orders: Order[] }) {
  const paid = orders.filter((o) => o.status === "paid");
  const failed = orders.filter((o) => o.status === "failed");
  const split = orders.filter((o) => o.legs.length > 1);
  const totalVolume = paid.reduce((sum, o) => sum + o.totalMinor, 0);
  const attempted = paid.length + failed.length;
  const successRate = attempted === 0 ? 0 : Math.round((paid.length / attempted) * 100);
  const avgLegs = paid.length === 0 ? 0 : paid.reduce((sum, o) => sum + o.legs.length, 0) / paid.length;
  const splitRate = orders.length === 0 ? 0 : Math.round((split.length / orders.length) * 100);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <Kpi label="Captured volume" value={formatMoney(totalVolume)} hint={`${paid.length} paid orders`} tone="good" />
      <Kpi label="Success rate" value={`${successRate}%`} hint={`${paid.length} paid · ${failed.length} failed`} tone={successRate >= 70 ? "good" : "bad"} />
      <Kpi label="Failed orders" value={String(failed.length)} hint="needs ops attention" tone={failed.length > 0 ? "bad" : "default"} />
      <Kpi label="Split-tender rate" value={`${splitRate}%`} hint={`${split.length} of ${orders.length} orders`} tone="split" />
      <Kpi label="Avg methods / paid order" value={avgLegs.toFixed(1)} hint="multi-method depth" />
    </div>
  );
}

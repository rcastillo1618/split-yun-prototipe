import Link from "next/link";
import { listOrders } from "@/lib/orders-store";
import { OrderRow } from "@/components/OrderRow";
import { KpiStrip } from "@/components/KpiStrip";
import { ResetButton } from "@/components/ResetButton";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

type Filter = "all" | "failed" | "split" | "paid" | "pending";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "failed", label: "Failed only" },
  { key: "split", label: "Split-tender only" },
  { key: "pending", label: "Pending" },
];

function applyFilter(orders: Order[], filter: Filter): Order[] {
  switch (filter) {
    case "failed":
      return orders.filter((o) => o.status === "failed");
    case "paid":
      return orders.filter((o) => o.status === "paid");
    case "pending":
      return orders.filter((o) => o.status === "pending");
    case "split":
      return orders.filter((o) => o.legs.length > 1);
    default:
      return orders;
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter: rawFilter } = await searchParams;
  const filter: Filter = (FILTERS.find((f) => f.key === rawFilter)?.key ?? "all") as Filter;

  const all = listOrders();
  const filtered = applyFilter(all, filter);

  const counts = {
    all: all.length,
    paid: all.filter((o) => o.status === "paid").length,
    failed: all.filter((o) => o.status === "failed").length,
    pending: all.filter((o) => o.status === "pending").length,
    split: all.filter((o) => o.legs.length > 1).length,
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Merchant dashboard</h1>
          <p className="text-stone-600">
            Souk Digital operations — orders, payment method breakdowns, and failure reasons.
          </p>
        </div>
        <ResetButton />
      </header>

      <KpiStrip orders={all} />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = f.key === filter;
          const n = counts[f.key];
          return (
            <Link
              key={f.key}
              href={`/dashboard?filter=${f.key}`}
              className={`rounded-full px-3 py-1.5 text-sm ring-1 ring-inset transition ${
                active
                  ? "bg-souk-500 text-white ring-souk-500"
                  : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-50"
              }`}
            >
              {f.label} <span className={active ? "text-souk-100" : "text-stone-400"}>· {n}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-3 px-4 text-xs uppercase tracking-wide text-stone-400">
        <span className="col-span-3">Order ID</span>
        <span className="col-span-4">Description</span>
        <span className="col-span-2">Total</span>
        <span className="col-span-1">Status</span>
        <span className="col-span-1">Methods</span>
        <span className="col-span-1 text-right">·</span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-stone-200 bg-white p-6 text-center text-stone-500">
          No orders match this filter.
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((o) => (
            <OrderRow key={o.id} order={o} />
          ))}
        </ul>
      )}
    </div>
  );
}

import Link from "next/link";
import { listOrders } from "@/lib/orders-store";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default function Home() {
  const pending = listOrders().filter((o) => o.status === "pending");
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          The Casablanca Split-Tender Checkout <span className="text-base font-normal text-stone-400">🇲🇦</span>
        </h1>
        <p className="max-w-2xl text-stone-600">
          Souk Digital&apos;s shoppers rarely have the full order total on a single card. Pick a pending order below
          and pay it off with up to 3 payment methods — card, bank transfer, digital wallet, or cash voucher. We&apos;ll
          even suggest a smart split based on your test wallet balances.
        </p>
        <p className="text-sm text-stone-500">
          Operations team? Visit the{" "}
          <Link className="text-souk-600 underline underline-offset-2" href="/dashboard">
            merchant dashboard
          </Link>{" "}
          to see how split-tender orders break down.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Pending orders ready for checkout</h2>
        {pending.length === 0 ? (
          <p className="rounded-lg border border-stone-200 bg-white p-6 text-center text-stone-500">
            No pending orders left. (Restart the dev server to reseed.)
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {pending.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/checkout/${o.id}`}
                  className="block rounded-lg border border-stone-200 bg-white p-4 shadow-sm transition hover:border-souk-500 hover:shadow"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{o.description}</p>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-stone-900">{formatMoney(o.totalMinor)}</p>
                  <p className="mt-1 text-xs text-stone-400">{o.id}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

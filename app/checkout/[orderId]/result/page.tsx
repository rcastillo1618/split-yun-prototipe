import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/orders-store";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "@/components/StatusBadge";
import { MethodIcon } from "@/components/MethodIcon";
import { CheckoutForm } from "@/components/CheckoutForm";
import { METHOD_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ResultPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const order = getOrder(orderId);
  if (!order) notFound();

  const isPaid = order.status === "paid";
  const isFailed = order.status === "failed";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-sm">
        <Link href="/" className="text-stone-500 hover:text-stone-700">
          ← Back to orders
        </Link>
        <Link href="/dashboard" className="text-stone-500 hover:text-stone-700">
          Merchant dashboard →
        </Link>
      </div>

      <div
        className={`rounded-xl border p-6 shadow-sm ${
          isPaid ? "border-emerald-200 bg-emerald-50" : isFailed ? "border-rose-200 bg-rose-50" : "border-stone-200 bg-white"
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-stone-500">{order.description}</p>
            <h1 className="mt-1 text-2xl font-semibold">
              {isPaid ? "Shukran! Your order is paid 🇲🇦" : isFailed ? "Payment didn't go through" : "Pending"}
            </h1>
            {isPaid && <p className="mt-1 text-sm text-emerald-800">All {order.legs.length} payment methods authorized and captured.</p>}
            <p className="mt-1 text-sm text-stone-500">{order.id}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <p className="mt-4 text-3xl font-bold">{formatMoney(order.totalMinor)}</p>
        {isFailed && order.failureReason && (
          <p className="mt-2 rounded-md bg-white/80 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
            <strong>Why:</strong> {order.failureReason}
          </p>
        )}
        {isPaid && order.paidAt && (
          <p className="mt-2 text-sm text-emerald-800">Captured at {new Date(order.paidAt).toLocaleString()}</p>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wider text-stone-500">Payment breakdown</h2>
        <ul className="space-y-2">
          {order.legs.map((leg) => (
            <li
              key={leg.id}
              className={`flex items-center justify-between rounded-lg border p-4 ${
                leg.status === "failed"
                  ? "border-rose-200 bg-rose-50"
                  : leg.status === "captured"
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-stone-200 bg-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <MethodIcon type={leg.type} />
                <div>
                  <p className="font-medium">{METHOD_LABEL[leg.type]}</p>
                  {leg.failureReason && <p className="text-xs text-rose-700">{leg.failureReason}</p>}
                  {leg.note && <p className="text-xs text-stone-500">{leg.note}</p>}
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatMoney(leg.amountMinor)}</p>
                <StatusBadge status={leg.status} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {isFailed && (
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-medium">Retry</h2>
          <p className="text-sm text-stone-600">
            Swap the failed payment method or adjust amounts and try again. Successful legs from the previous attempt
            are locked above; here we re-submit a fresh attempt (new Idempotency-Key) so the prototype treats it as a
            new transaction.
          </p>
          <CheckoutForm order={order} retryFrom={order.legs} />
        </section>
      )}
    </div>
  );
}

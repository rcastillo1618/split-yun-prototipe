import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getOrder } from "@/lib/orders-store";
import { formatMoney } from "@/lib/money";
import { CheckoutForm } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const order = getOrder(orderId);
  if (!order) notFound();
  if (order.status === "paid") {
    redirect(`/checkout/${orderId}/result`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-sm">
        <Link href="/" className="text-stone-500 hover:text-stone-700">
          ← Back
        </Link>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-xs uppercase tracking-wider text-stone-400">Order</p>
        <h1 className="mt-1 text-xl font-semibold">{order.description}</h1>
        <p className="mt-2 text-3xl font-bold text-stone-900">{formatMoney(order.totalMinor)}</p>
        <p className="mt-1 text-xs text-stone-400">{order.id}</p>
      </div>

      <CheckoutForm order={order} />
    </div>
  );
}

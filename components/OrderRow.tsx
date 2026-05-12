"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Order } from "@/lib/types";
import { METHOD_LABEL } from "@/lib/types";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "./StatusBadge";
import { MethodIcon } from "./MethodIcon";

export function OrderRow({ order }: { order: Order }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [voidingLeg, setVoidingLeg] = useState<string | null>(null);
  const isFailed = order.status === "failed";
  const isSplit = order.legs.length > 1;
  const orphanedAuth = isFailed && order.legs.some((l) => l.status === "authorized");

  async function voidLeg(legId: string) {
    setVoidingLeg(legId);
    await fetch(`/api/orders/${order.id}/legs/${legId}/void`, { method: "POST" });
    router.refresh();
    setVoidingLeg(null);
  }

  return (
    <li
      className={`rounded-lg border bg-white shadow-sm transition ${
        isFailed ? "border-l-4 border-l-rose-500 border-y-stone-200 border-r-stone-200" : "border-stone-200"
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="grid w-full grid-cols-12 items-center gap-3 px-4 py-3 text-left hover:bg-stone-50"
      >
        <span className="col-span-3 truncate font-mono text-xs text-stone-500">{order.id}</span>
        <span className="col-span-4 truncate">{order.description}</span>
        <span className="col-span-2 font-medium">{formatMoney(order.totalMinor)}</span>
        <span className="col-span-1"><StatusBadge status={order.status} /></span>
        <span className="col-span-1 text-xs text-stone-500">
          {order.legs.length} {order.legs.length === 1 ? "method" : "methods"}
          {isSplit && " · split"}
        </span>
        <span className="col-span-1 text-right text-xs text-stone-400">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="border-t border-stone-200 bg-stone-50/60 px-4 py-3">
          <div className="grid grid-cols-2 gap-3 text-xs text-stone-500">
            <p>Created: {new Date(order.createdAt).toLocaleString()}</p>
            {order.paidAt && <p>Paid: {new Date(order.paidAt).toLocaleString()}</p>}
          </div>

          {isFailed && order.failureReason && (
            <p className="mt-3 rounded-md border border-rose-200 bg-white p-3 text-sm text-rose-800">
              <strong>Failure:</strong> {order.failureReason}
            </p>
          )}

          {orphanedAuth && (
            <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              ⚠ One leg authorized successfully but the order failed overall — the authorization hold is still live. Void
              orphan legs below to release the funds (in production this would happen automatically).
            </p>
          )}

          {order.legs.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">No payment attempts yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {order.legs.map((leg) => (
                <li
                  key={leg.id}
                  className={`flex items-center justify-between gap-3 rounded-md border bg-white p-3 ${
                    leg.status === "failed"
                      ? "border-rose-200"
                      : leg.status === "captured"
                        ? "border-emerald-200"
                        : leg.status === "authorized"
                          ? "border-blue-200"
                          : leg.status === "voided"
                            ? "border-stone-300 opacity-70"
                            : "border-stone-200"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <MethodIcon type={leg.type} />
                    <div>
                      <p className="text-sm font-medium">{METHOD_LABEL[leg.type]}</p>
                      {leg.failureReason && <p className="text-xs text-rose-700">{leg.failureReason}</p>}
                      {leg.note && <p className="text-xs text-stone-500">{leg.note}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">{formatMoney(leg.amountMinor)}</span>
                    <StatusBadge status={leg.status} />
                    {leg.status === "authorized" && (
                      <button
                        type="button"
                        disabled={voidingLeg === leg.id}
                        onClick={() => voidLeg(leg.id)}
                        className="rounded-md border border-stone-300 px-2 py-1 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-60"
                        title="Release this authorization hold"
                      >
                        {voidingLeg === leg.id ? "Voiding…" : "Void"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

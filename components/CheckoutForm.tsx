"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { MethodType, Order, PaymentLeg } from "@/lib/types";
import { METHOD_TYPES, METHOD_LABEL } from "@/lib/types";
import { formatMoney } from "@/lib/money";
import { describeRules } from "@/lib/simulator";

type Balance = { type: MethodType; label: string; hint: string; availableMinor: number | null };
type RecommendedLeg = { type: MethodType; amountMinor: number };
type Recommendation = { legs: RecommendedLeg[]; rationale: string };

type DraftLeg = {
  uid: string;
  type: MethodType;
  amountMajor: string;
  lockedFromRetry?: boolean;
  retrySourceLeg?: PaymentLeg;
};

function newDraft(type: MethodType = "card", amountMajor = ""): DraftLeg {
  return { uid: Math.random().toString(36).slice(2, 10), type, amountMajor };
}

function parseMajor(s: string): number | null {
  if (!s.trim()) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function CheckoutForm({
  order,
  retryFrom,
}: {
  order: Order;
  retryFrom?: PaymentLeg[];
}) {
  const router = useRouter();

  const initialDrafts: DraftLeg[] = useMemo(() => {
    if (retryFrom && retryFrom.length) {
      return retryFrom.map((leg) => ({
        uid: Math.random().toString(36).slice(2, 10),
        type: leg.type,
        amountMajor: (leg.amountMinor / 100).toString(),
        lockedFromRetry: leg.status === "authorized" || leg.status === "captured",
        retrySourceLeg: leg,
      }));
    }
    return [newDraft()];
  }, [retryFrom]);

  const [drafts, setDrafts] = useState<DraftLeg[]>(initialDrafts);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [recommendationDismissed, setRecommendationDismissed] = useState(false);

  useEffect(() => {
    if (retryFrom) return;
    fetch(`/api/balances?totalMinor=${order.totalMinor}`)
      .then((r) => r.json())
      .then((d: { balances: Balance[]; recommendation: Recommendation | null }) => {
        setBalances(d.balances);
        setRecommendation(d.recommendation);
      })
      .catch(() => {});
  }, [order.totalMinor, retryFrom]);

  function applyRecommendation() {
    if (!recommendation) return;
    setDrafts(
      recommendation.legs.map((leg) => ({
        uid: Math.random().toString(36).slice(2, 10),
        type: leg.type,
        amountMajor: (leg.amountMinor / 100).toString(),
      })),
    );
  }

  const allocatedMinor = drafts.reduce((sum, d) => {
    const m = parseMajor(d.amountMajor);
    return sum + (m ?? 0);
  }, 0);
  const remainingMinor = order.totalMinor - allocatedMinor;
  const overAllocated = remainingMinor < 0;
  const underAllocated = remainingMinor > 0;
  const exactMatch = remainingMinor === 0 && drafts.every((d) => parseMajor(d.amountMajor) !== null && parseMajor(d.amountMajor)! > 0);

  function updateDraft(uid: string, patch: Partial<DraftLeg>) {
    setDrafts((d) => d.map((x) => (x.uid === uid ? { ...x, ...patch } : x)));
  }

  function removeDraft(uid: string) {
    setDrafts((d) => (d.length > 1 ? d.filter((x) => x.uid !== uid) : d));
  }

  function addDraft() {
    setDrafts((d) => (d.length < 3 ? [...d, newDraft()] : d));
  }

  function fillRemainingOn(uid: string) {
    setDrafts((d) =>
      d.map((x) => {
        if (x.uid !== uid) return x;
        const others = d.reduce((sum, y) => (y.uid === uid ? sum : sum + (parseMajor(y.amountMajor) ?? 0)), 0);
        const fill = Math.max(0, order.totalMinor - others);
        return { ...x, amountMajor: (fill / 100).toString() };
      }),
    );
  }

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const res = await fetch(`/api/orders/${order.id}/pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          legs: drafts.map((d) => ({ type: d.type, amountMinor: parseMajor(d.amountMajor) ?? 0 })),
        }),
      });
      const data = await res.json();
      if (!res.ok && !data.order) {
        setError(data.error?.message ?? `Request failed (${res.status})`);
        setSubmitting(false);
        return;
      }
      router.push(`/checkout/${order.id}/result`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {retryFrom && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Retry mode.</strong> Authorized legs are locked. Edit the failed leg or swap its method, then resubmit.
        </div>
      )}

      {!retryFrom && balances.length > 0 && (
        <details className="rounded-lg border border-stone-200 bg-white open:bg-stone-50/40">
          <summary className="cursor-pointer list-none px-4 py-2 text-xs font-medium uppercase tracking-wider text-stone-500">
            <span className="inline-flex items-center gap-2">
              <span>Your test wallet · tap to view balances</span>
              <span className="text-[10px] font-normal normal-case tracking-normal text-stone-400">prototype only</span>
            </span>
          </summary>
          <ul className="grid gap-2 px-4 pb-3 sm:grid-cols-2">
            {balances.map((b) => (
              <li key={b.type} className="rounded-md border border-stone-200 bg-white p-2 text-xs">
                <p className="font-medium text-stone-800">{b.label}</p>
                <p className="text-stone-500">{b.hint}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {!retryFrom && recommendation && !recommendationDismissed && (
        <div className="rounded-lg border border-souk-200 bg-souk-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-souk-700">💡 Smart split suggestion</p>
              <p className="mt-1 text-sm text-stone-800">{recommendation.rationale}</p>
              <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                {recommendation.legs.map((leg, i) => (
                  <li key={i} className="rounded-full bg-white px-2 py-1 ring-1 ring-souk-200">
                    <strong>{METHOD_LABEL[leg.type]}</strong>: {formatMoney(leg.amountMinor)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={applyRecommendation}
                className="rounded-md bg-souk-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-souk-600"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setRecommendationDismissed(true)}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-50"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {drafts.map((draft, idx) => {
          const isFailedLegRetry = draft.retrySourceLeg?.status === "failed";
          return (
            <div
              key={draft.uid}
              className={`rounded-lg border p-4 ${
                isFailedLegRetry
                  ? "border-rose-200 bg-rose-50"
                  : draft.lockedFromRetry
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-stone-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>Payment method {idx + 1}</span>
                {draft.lockedFromRetry && <span className="font-medium text-emerald-700">already authorized</span>}
                {isFailedLegRetry && (
                  <span className="font-medium text-rose-700">previous failure: {draft.retrySourceLeg?.failureReason}</span>
                )}
              </div>

              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px_auto]">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-stone-600">Method</span>
                  <select
                    value={draft.type}
                    disabled={draft.lockedFromRetry}
                    onChange={(e) => updateDraft(draft.uid, { type: e.target.value as MethodType })}
                    className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm disabled:bg-stone-100"
                  >
                    {METHOD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {METHOD_LABEL[t]}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-stone-400">{describeRules(draft.type)}</span>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-stone-600">Amount (MAD)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={draft.amountMajor}
                    disabled={draft.lockedFromRetry}
                    onChange={(e) => updateDraft(draft.uid, { amountMajor: e.target.value })}
                    placeholder="0.00"
                    className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm disabled:bg-stone-100"
                  />
                </label>

                <div className="flex items-end gap-2">
                  {!draft.lockedFromRetry && (
                    <button
                      type="button"
                      onClick={() => fillRemainingOn(draft.uid)}
                      className="rounded-md border border-stone-300 px-2 py-2 text-xs text-stone-600 hover:bg-stone-50"
                      title="Fill remaining amount"
                    >
                      Fill rest
                    </button>
                  )}
                  {drafts.length > 1 && !draft.lockedFromRetry && (
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.uid)}
                      className="rounded-md border border-stone-300 px-2 py-2 text-xs text-stone-500 hover:bg-stone-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {drafts.length < 3 && (
        <button
          type="button"
          onClick={addDraft}
          className="w-full rounded-lg border border-dashed border-stone-300 px-3 py-3 text-sm text-stone-600 hover:bg-stone-50"
        >
          + Add another payment method ({drafts.length}/3)
        </button>
      )}

      <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-stone-600">Order total</span>
          <span className="font-medium">{formatMoney(order.totalMinor)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-stone-600">Allocated</span>
          <span className="font-medium">{formatMoney(allocatedMinor)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between border-t border-stone-200 pt-2">
          <span className="text-stone-600">{remainingMinor >= 0 ? "Remaining" : "Over by"}</span>
          <span
            className={`font-semibold ${
              overAllocated ? "text-rose-700" : underAllocated ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {formatMoney(Math.abs(remainingMinor))}
            {overAllocated && " (too much)"}
            {underAllocated && " (short)"}
            {exactMatch && " ✓"}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>
      )}

      <button
        type="button"
        disabled={!exactMatch || submitting}
        onClick={submit}
        className="w-full rounded-lg bg-souk-500 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-souk-600 disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {submitting ? "Authorizing all payment methods..." : retryFrom ? "Retry payment" : "Pay now"}
      </button>

      <p className="text-center text-xs text-stone-400">
        A fresh Idempotency-Key is generated each submit — replays return the cached response.
      </p>
    </div>
  );
}

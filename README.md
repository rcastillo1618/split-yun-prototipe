# Souk Split-Tender — Yuno Take-Home Prototype

> Casablanca's fastest-growing marketplace was losing 34% of mid-to-high-value carts because their gateway only accepted one payment instrument per transaction. This prototype proves Yuno can solve that: a customer can pay one order with up to 3 payment methods, the backend authorizes all-or-nothing with idempotency, and the merchant dashboard shows the breakdown — including exactly which method failed and why.

## Quickstart

Requires **Node 20+**.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest suite (18 tests across simulator, validation, recommender)
```

No database, no env vars, no auth.

## What's in the box

- ✅ **Multi-method payment processing** — 1–3 legs per order, all-or-nothing authorize + capture
- ✅ **Allocation validation** — under-allocation, over-allocation, and method-count limits all surface structured errors
- ✅ **Idempotency** — `Idempotency-Key` required on the pay endpoint; replays return the cached response with `x-idempotent-replay: true`
- ✅ **Authorization simulation** — deterministic rules per method type so every demo scenario is reproducible
- ✅ **Customer checkout UI** — live allocation math, "Fill rest" helper, per-method rule hints
- ✅ **Smart split recommendation** *(stretch)* — based on simulated card/wallet balances, with one-click apply
- ✅ **Retry mode** *(stretch)* — on failure, authorized legs are locked and the failed leg becomes editable
- ✅ **Merchant dashboard** — KPI strip (volume, success rate, split-tender rate, avg methods/order), filter chips, expandable leg breakdowns
- ✅ **Leg-level void** *(stretch — partial-capture pattern)* — release orphaned authorization holds left over from partial failures
- ✅ **Reset endpoint + button** — reseed the demo state without restarting
- ✅ **API.md** — every endpoint with copy-pasteable cURL recipes

## Architecture

> One-page module diagram + layering rules: [`ARCHITECTURE.md`](./ARCHITECTURE.md)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | One repo, API routes + React UI in the same file tree, server components for free initial-load data |
| Styling | **Tailwind CSS** | Zero design-system overhead — atomic classes get a clean prototype quickly |
| Validation | **Zod** | Money math is load-bearing; Zod gives runtime + compile-time guarantees on the pay endpoint |
| Storage | **In-memory `Map` on `globalThis`** | Survives Next.js dev-mode HMR but resets on full restart. Swap for SQLite/Postgres in prod (~30 lines around `store.ts`) |
| Auth simulation | **Deterministic hash + rules** | Same input → same outcome, so demos are reproducible. Rules are tuned so every required edge case (over-allocation, partial failure, retry) is reachable from the seeded data |

### Data model (`lib/types.ts`)

- `Order` has a `totalMinor` (integer MAD cents), a status (`pending` / `paid` / `failed`), and zero-or-more `PaymentLeg`s
- `PaymentLeg` has a `type` (card / bank_transfer / wallet / cash_voucher), `amountMinor`, and a status (`pending` / `authorized` / `captured` / `failed`)
- All money is integer minor units end-to-end; formatting happens only at the UI edge (`lib/money.ts`)

### The pay endpoint (`app/api/orders/[id]/pay/route.ts`)

This is the heart of the system. Request flow:

1. **Idempotency check** — `Idempotency-Key` header is required (400 if missing). If we've seen the key before, we replay the cached response byte-for-byte with `x-idempotent-replay: true`. Duplicate clicks → identical response, no duplicate processing.
2. **Order lookup** — 404 if missing, 409 if already paid.
3. **Schema + sum validation** — Zod for shape, custom rule for `sum(legs.amountMinor) === order.totalMinor`. Under- or over-allocation returns 422 with a structured `AMOUNT_MISMATCH` error.
4. **Authorize each leg** sequentially via `lib/simulator.ts`. Each leg ends up `authorized` or `failed` with a reason.
5. **All-or-nothing commit** — if every leg authorized, mark them all `captured` and the order `paid`. If any leg failed, the order is marked `failed` with the first failure reason surfaced; successful legs stay `authorized` (in production we'd void them; we annotate this in the dashboard).
6. **Cache + return** — same key replays this response.

### Authorization simulator (`lib/simulator.ts`)

Deterministic rules per method type:

| Method | Rule | Demo coverage |
|---|---|---|
| `card` | Fails if amount > 1,000.00 MAD | Exactly mirrors the Souk scenario — single card can't cover 1,200 MAD orders |
| `bank_transfer` | Fails ~25% by hash of `(orderId, legIndex, type, amount)` | Random-ish but reproducible |
| `wallet` | Fails if amount in MAD is divisible by 7 | Easter egg + a third failure path |
| `cash_voucher` | Always authorizes (in prod it would stay pending until kiosk redemption) | Surfaced as a `note` on the leg |

## Testing the split-tender flow

The store seeds 12 orders at boot: 5 paid (4 split, 1 single-method), 3 failed (one per failure type), 4 pending. Walk through these scenarios — they cover every acceptance criterion:

1. **Happy split — two methods**  
   Home → click the 120.00 MAD "leather bag" pending order → set Card = 70, Bank transfer = 50 → "Pay now" → result page shows ✓ paid with both legs `captured`. Dashboard reflects it.

2. **Happy split — three methods**  
   "Beni Ourain rug" 2,500 MAD pending order → Card 600, Bank transfer 900, Wallet 1,000 → Pay → all `captured`.

3. **Under-allocation** (acceptance criterion)  
   On any pending order, allocate less than the total → footer shows "short by X MAD" in amber, **Pay now** is disabled. Force a POST in devtools → API returns 422 with `AMOUNT_MISMATCH`.

4. **Over-allocation** (acceptance criterion)  
   Allocate more than total → footer shows red "over by X MAD (too much)", button disabled, API also returns 422 if forced.

5. **Partial authorization failure** (acceptance criterion)  
   On the 1,200 MAD "leather bag" order: Card = 1,100, Bank transfer = 100 → submit. Card leg fails ( > 1,000 MAD cap), bank leg authorizes. **The order is marked failed**, the result page renders the failed card row in red with "Insufficient card balance", and the dashboard row gets a red left-border and shows the failure reason.

6. **Retry with a different method** (stretch goal)  
   On that failure screen, scroll to the "Retry" form: the authorized bank leg is locked (green), the failed card row is editable. Change Card → Wallet 1,100 (not divisible by 7) → "Retry payment" → success.

7. **Idempotency** (acceptance criterion)  
   Open devtools → Network → on a successful pay request, right-click → "Copy as fetch" → run it again in the console. The server replays the cached response (look for `x-idempotent-replay: true`) and the order is not double-charged. Verify with `GET /api/orders/<id>`.

8. **Dashboard filters + KPIs**  
   `/dashboard` → the KPI strip shows captured volume, success rate, failed-order count, split-tender %, and avg methods per paid order. Click "Failed only" → failed rows only. Click "Split-tender only" → all orders with 2+ legs. Each row expands to show the leg breakdown.

9. **Void an orphan authorization** (stretch — partial-capture pattern)  
   Expand a failed order with an `authorized` leg (e.g. `ord_failed_card`). The amber banner notes the orphan auth. Click **Void** on the authorized leg → it transitions to `voided` and the badge greys out. In production this is what releases the funds back to the customer when the split couldn't go through.

10. **Smart split recommendation** (stretch — recommendation engine)  
    On any checkout, scroll to the orange "Smart split suggestion" card. The recommender knows the test wallet balances (700 MAD card, 500 MAD wallet) and the simulator's quirks (card cap, wallet 7-MAD rule), so its suggestion is guaranteed to authorize. Click **Apply** to one-click-fill the form.

11. **Reset the demo**  
    Top-right of `/dashboard` → "↻ Reset demo data" wipes state and reseeds. Useful between recorded takes.

## What I'd add with another 4 hours

- **Real void on partial failure.** Right now, when one leg fails, the others stay `authorized` indefinitely. A real implementation would issue void calls and reflect `voided` status on each leg.
- **Persistence.** Drop in SQLite via `better-sqlite3` so state survives restarts; the store's interface (`listOrders`, `getOrder`, `saveOrder`, idempotency map) is the only thing that needs to change.
- **Idempotency-Key TTL.** Currently the cache grows forever. Production would use Redis with an expiry (typically 24h).
- **Automated tests.** Vitest for the simulator + validation, Playwright for the happy / failure / retry / idempotency flows.
- **Partial capture endpoint.** Stretch goal in the brief — let the merchant capture one leg and void another (e.g., item out of stock).
- **Webhook hooks.** Mock outbound webhooks (`order.paid`, `order.failed`) so Souk's order system gets notified.
- **Currency conversion preview.** Stretch goal — show EUR↔MAD with FX rate for cross-border tenders.

## Reflection

If I had another 4 hours, I'd invest most of it in the *production-shape* details rather than more features: real voiding on partial failure, an idempotency TTL, persistence, and a small Vitest/Playwright suite for the pay endpoint and the retry flow. Those are the things a reviewer would actually probe before approving this for a real merchant. The fun stretch goals (FX preview, method recommendations) are quick wins by comparison, but they don't reduce the risk of the core flow misbehaving in production.

The seeded dataset and the deterministic simulator are the parts I'd ship as-is — they make every acceptance criterion reproducibly demonstrable, which matters more than a slicker UI.

## File map

```
app/
  page.tsx                                 # Landing — pending orders
  layout.tsx                               # Shell + nav
  checkout/[orderId]/page.tsx              # Customer split-tender UI
  checkout/[orderId]/result/page.tsx       # Success / failure + retry form
  dashboard/page.tsx                       # Merchant dashboard
  api/
    orders/route.ts                        # GET list, POST create
    orders/[id]/route.ts                   # GET one order
    orders/[id]/pay/route.ts               # POST split-tender pay (idempotent)
    orders/[id]/legs/[legId]/void/route.ts # POST release orphan auth
    balances/route.ts                      # GET test balances + recommendation
    reset/route.ts                         # POST wipe + reseed
lib/
  types.ts                                 # Order, PaymentLeg, enums
  money.ts                                 # Integer minor units, formatting
  store.ts                                 # In-memory store + seed + idempotency cache + void
  simulator.ts                             # Deterministic authorization rules
  validation.ts                            # Zod schemas
  balances.ts                              # Test card/wallet balances + recommender
components/
  CheckoutForm.tsx                         # Live allocation math + retry mode + recommendation banner
  OrderRow.tsx                             # Dashboard expandable row + void actions
  KpiStrip.tsx                             # Dashboard aggregate metrics
  ResetButton.tsx                          # Reset demo data
  StatusBadge.tsx, MethodIcon.tsx
tests/
  simulator.test.ts                        # Deterministic auth rules
  validation.test.ts                       # Schema + sum-rule
  balances.test.ts                         # Recommender always sums to total
API.md                                     # Full API surface with cURL recipes
```

— Built as a prototype: throwaway-grade code, single command to run, in-memory state, no polish beyond what makes the demo legible. Production-shape changes are listed above.

# Architecture

One-page tour of how the prototype is shaped, and why.

## Shape

```mermaid
flowchart TB
    subgraph http["HTTP transport — thin adapters"]
        pay["POST /api/orders/[id]/pay"]
        void["POST /api/orders/[id]/legs/[legId]/void"]
        list["GET / POST  /api/orders"]
        bal["GET /api/balances"]
        reset["POST /api/reset"]
    end

    subgraph domain["Domain — deep modules"]
        payments["lib/payments<br/>attemptPayment · voidLegPayment"]
        sim["lib/simulator<br/>authorize · wouldAuthorize"]
        rec["lib/balances<br/>recommendSplit"]
        val["lib/validation<br/>Zod schemas + sum rule"]
    end

    subgraph storage["Storage seams"]
        store["lib/orders-store<br/>in-memory Map"]
        idem["lib/idempotency<br/>withIdempotency()"]
    end

    subgraph data["Data + types"]
        seed["lib/seed<br/>12 fixtures"]
        types["lib/types · lib/money"]
    end

    pay --> idem
    pay --> payments
    void --> payments
    list --> store
    bal --> rec
    reset --> store
    reset --> idem

    payments --> store
    payments --> sim
    payments --> val
    rec --> sim

    store --> seed
```

## Layering rules

- **HTTP routes are transport-only.** They parse the request, dispatch to a single domain function, and translate the result back to HTTP. No business logic lives here.
- **The pay route wraps its whole body in `withIdempotency(key, handler)`.** Cache hits short-circuit before the handler runs; misses run it and cache whatever it returned — including error responses.
- **`lib/payments` is the deep module for the payment lifecycle.** Returns a discriminated union (`success` / `failed` / `amount-mismatch` / `not-found` / `already-paid` / `voided` / `invalid-state`) so the route handler is a typed dispatch table.
- **`lib/simulator` is the single source of truth for authorization rules.** Side-effect-free predictable rules live in `wouldAuthorize`; `authorize` extends it with rules that depend on order context (bank-transfer hashing).
- **`lib/balances` consults the simulator** rather than re-encoding rules. The recommender's tests guarantee every produced leg passes `wouldAuthorize`.
- **`lib/orders-store` and `lib/idempotency` are the swap points.** When this graduates to a real DB / Redis, those two files change and nothing else does.

## Why these seams

- **`withIdempotency` is the natural Redis seam.** Today it's a `Map` on `globalThis`. A production swap is one file: same signature, different backing store, plus a TTL argument.
- **`lib/orders-store` is the natural Postgres / SQLite seam.** All four exports map cleanly to `INSERT` / `SELECT` / `UPDATE`. The seed function takes a `Map` today and would take a connection tomorrow.
- **The payment result as a tagged union** means the HTTP layer never knows about validation, authorization, or persistence details. Adding a webhook (`order.paid` / `order.failed`) is one new line at one site — match `kind === "success"` and dispatch.

## Test strategy

- **The interface is the test surface.** 37 Vitest tests live at the domain-module boundaries, not at HTTP. Every behavior described in the rubric is reachable through a function call:

| Test file | What it covers |
|---|---|
| `tests/payments.test.ts` | Happy split, under/over-allocation, partial-failure orphan auth, already-paid guard, leg-void state machine |
| `tests/idempotency.test.ts` | First-call runs handler, repeat replays cache, error responses cache too, different keys re-run |
| `tests/simulator.test.ts` | Card cap, wallet 7-rule, cash-voucher note, deterministic bank-transfer, `wouldAuthorize` agrees with `authorize` on predictable rules |
| `tests/balances.test.ts` | Recommender always sums to total, prefers card-only when possible, falls back to bank-transfer, never proposes a leg that `wouldAuthorize` rejects |
| `tests/validation.test.ts` | Zod schema rejects empties / over-3 legs / negatives / unknown methods; `legsSumMinor` is correct |

- **HTTP smoke tests are manual** (the cURL recipes in `API.md`). Integration tests on top of the route handlers would be the next investment if this graduated past prototype.

## What does *not* live in `lib/`

- React state. The customer checkout form holds form state, fetch logic, and recommendation UI in `components/CheckoutForm.tsx`. The dashboard's row expansion + void action live in `components/OrderRow.tsx`. These are intentionally co-located UI — splitting them would just spread the same complexity across more files.
- The seed. It's data, not logic; it could move to a JSON file when the store becomes a real DB.

## What I'd refactor next

In rough priority:

1. **`Money` as a branded type.** Every `amountMinor: number` is a place a wrong unit silently passes type-checks. A `Mad` newtype with constructor + arithmetic helpers would deepen `lib/money`. Today the friction is theoretical for a single-currency prototype.
2. **A `voidAllOrphans(orderId)` convenience** on `lib/payments` for the partial-failure case. Currently the dashboard voids legs one at a time; a single call would be the natural production shape.
3. **Webhook dispatch from inside `attemptPayment`.** When the result is `success` or `failed`, emit a typed event (in-process bus today, real webhooks later). Keeps "what changed" co-located with the change.

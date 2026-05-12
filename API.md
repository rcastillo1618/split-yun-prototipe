# API Reference

All endpoints are JSON. The dev server defaults to `http://localhost:3000` (or whatever port Next picks). All amounts are integer **minor units** of MAD (i.e. centimes — 100 = 1.00 MAD).

## Conventions

| Header | Endpoint | Required | Purpose |
|---|---|---|---|
| `Idempotency-Key` | `POST /api/orders/[id]/pay` | yes | Replays the first response for repeated keys. Generate a fresh UUID per attempt |
| `Content-Type` | any `POST` | yes | Always `application/json` |

## Error shape

Every error response is `{ "error": { "code": "...", "message": "..." } }` with one of the codes below.

| Code | When |
|---|---|
| `NOT_FOUND` | Order or leg ID missing |
| `LEG_NOT_FOUND` | Leg ID not on the specified order |
| `BAD_JSON` | Body wasn't parseable |
| `VALIDATION` | Zod schema rejected the body — `issues[]` included |
| `AMOUNT_MISMATCH` | `sum(legs) !== order.totalMinor`. Includes `expectedMinor` and `gotMinor` |
| `ALREADY_PAID` | Trying to pay an order that's already `paid` |
| `IDEMPOTENCY_KEY_REQUIRED` | Header missing on pay endpoint |
| `INVALID_STATE` | Trying to void a leg that isn't `authorized` |

## Orders

### `GET /api/orders`

Query params:
- `status` — `pending` | `paid` | `failed`
- `splitOnly` — `true` to only return orders with 2+ legs

```bash
curl -s http://localhost:3000/api/orders
curl -s "http://localhost:3000/api/orders?status=failed"
curl -s "http://localhost:3000/api/orders?splitOnly=true"
```

### `POST /api/orders`

```bash
curl -s -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"description":"Test order","totalMinor":120000}'
```

### `GET /api/orders/{id}`

```bash
curl -s http://localhost:3000/api/orders/ord_pending_souk_classic
```

## Pay (the heart of the system)

### `POST /api/orders/{id}/pay`

Requires `Idempotency-Key`. Body must contain 1–3 legs whose `amountMinor` sum equals the order total exactly.

**Happy split — 700 card + 500 bank on a 1,200 MAD order:**
```bash
curl -s -X POST http://localhost:3000/api/orders/ord_pending_souk_classic/pay \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{
    "legs": [
      {"type": "card", "amountMinor": 70000},
      {"type": "bank_transfer", "amountMinor": 50000}
    ]
  }'
```

**Under-allocation → 422 `AMOUNT_MISMATCH`:**
```bash
curl -s -X POST http://localhost:3000/api/orders/ord_pending_high/pay \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"legs":[{"type":"card","amountMinor":70000},{"type":"bank_transfer","amountMinor":40000}]}'
```

**Partial authorization failure — card exceeds 1,000 MAD cap:**
```bash
curl -s -X POST http://localhost:3000/api/orders/ord_pending_high/pay \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"legs":[{"type":"card","amountMinor":110000},{"type":"bank_transfer","amountMinor":140000}]}'
```

Response: `200` with `order.status === "failed"`, the card leg's `status === "failed"` and a reason, the bank leg stays `authorized` (orphan auth — clean it up with the void endpoint below).

**Idempotency replay** — repeat any successful pay request with the same `Idempotency-Key` and observe `x-idempotent-replay: true` plus the original response body.

## Lifecycle actions

### `POST /api/orders/{id}/legs/{legId}/void`

Releases an orphaned authorization hold. Only legs in `authorized` state can be voided.

```bash
curl -s -X POST http://localhost:3000/api/orders/ord_failed_card/legs/<legId>/void
```

## Recommendations & balances

### `GET /api/balances?totalMinor={n}`

Returns simulated wallet balances and (when `totalMinor` is provided) an optimal split. The recommender is balance-aware *and* simulator-aware — it avoids amounts that would deterministically fail (wallet legs at multiples of 7 MAD, card legs over 1,000 MAD).

```bash
curl -s "http://localhost:3000/api/balances?totalMinor=120000"
```

## Demo lifecycle

### `POST /api/reset`

Wipes the in-memory store and reseeds the 12 fixture orders + clears the idempotency cache. Useful when re-running the full demo.

```bash
curl -s -X POST http://localhost:3000/api/reset
```

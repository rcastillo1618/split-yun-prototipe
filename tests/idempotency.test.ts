import { describe, it, expect, beforeEach, vi } from "vitest";
import { withIdempotency, clearIdempotencyCache } from "@/lib/idempotency";

beforeEach(() => {
  clearIdempotencyCache();
});

describe("withIdempotency", () => {
  it("runs the handler on the first call and returns its result", async () => {
    const handler = vi.fn().mockResolvedValue({ status: 200, body: { ok: true } });
    const r = await withIdempotency("k1", handler);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(r.replayed).toBe(false);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true });
  });

  it("replays the cached response on repeated keys without re-running the handler", async () => {
    const handler = vi.fn().mockResolvedValue({ status: 200, body: { id: "abc" } });
    await withIdempotency("k2", handler);
    const second = await withIdempotency("k2", handler);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(second.replayed).toBe(true);
    expect(second.body).toEqual({ id: "abc" });
  });

  it("caches and replays error responses just like success ones", async () => {
    const errorBody = { error: { code: "VALIDATION", message: "bad" } };
    const handler = vi.fn().mockResolvedValue({ status: 422, body: errorBody });
    await withIdempotency("err1", handler);
    const second = await withIdempotency("err1", handler);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(second.status).toBe(422);
    expect(second.body).toEqual(errorBody);
    expect(second.replayed).toBe(true);
  });

  it("runs the handler again for a different key", async () => {
    const handler = vi.fn().mockResolvedValue({ status: 200, body: {} });
    await withIdempotency("a", handler);
    await withIdempotency("b", handler);
    expect(handler).toHaveBeenCalledTimes(2);
  });
});

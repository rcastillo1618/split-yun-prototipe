import { NextRequest, NextResponse } from "next/server";
import { PayRequestSchema } from "@/lib/validation";
import { attemptPayment, type AttemptPaymentResult } from "@/lib/payments";
import { withIdempotency } from "@/lib/idempotency";

function paymentResultToHttp(r: AttemptPaymentResult): { status: number; body: unknown } {
  switch (r.kind) {
    case "success":
    case "failed":
      return { status: 200, body: { order: r.order } };
    case "amount-mismatch": {
      const diff = Math.abs(r.expectedMinor - r.gotMinor) / 100;
      return {
        status: 422,
        body: {
          error: {
            code: "AMOUNT_MISMATCH",
            message:
              r.gotMinor < r.expectedMinor
                ? `Under-allocated by ${diff} MAD`
                : `Over-allocated by ${diff} MAD`,
            expectedMinor: r.expectedMinor,
            gotMinor: r.gotMinor,
          },
        },
      };
    }
    case "not-found":
      return { status: 404, body: { error: { code: "NOT_FOUND", message: "Order not found" } } };
    case "already-paid":
      return {
        status: 409,
        body: { error: { code: "ALREADY_PAID", message: "Order already paid" }, order: r.order },
      };
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const idempotencyKey = req.headers.get("idempotency-key");

  if (!idempotencyKey) {
    return NextResponse.json(
      { error: { code: "IDEMPOTENCY_KEY_REQUIRED", message: "Idempotency-Key header is required" } },
      { status: 400 },
    );
  }

  const result = await withIdempotency(idempotencyKey, async () => {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return { status: 400, body: { error: { code: "BAD_JSON", message: "Invalid JSON body" } } };
    }
    const parsed = PayRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        status: 422,
        body: {
          error: { code: "VALIDATION", message: "Invalid pay request", issues: parsed.error.issues },
        },
      };
    }
    return paymentResultToHttp(attemptPayment(id, parsed.data.legs));
  });

  const headers: Record<string, string> = {};
  if (result.replayed) headers["x-idempotent-replay"] = "true";
  return NextResponse.json(result.body, { status: result.status, headers });
}

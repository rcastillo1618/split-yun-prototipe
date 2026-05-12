import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listOrders, createPendingOrder } from "@/lib/orders-store";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status");
  const splitOnly = req.nextUrl.searchParams.get("splitOnly") === "true";

  let orders = listOrders();
  if (status && (status === "pending" || status === "paid" || status === "failed")) {
    orders = orders.filter((o) => o.status === status);
  }
  if (splitOnly) {
    orders = orders.filter((o) => o.legs.length > 1);
  }
  return NextResponse.json({ orders });
}

const CreateOrderSchema = z.object({
  description: z.string().min(1).max(200),
  totalMinor: z.number().int().positive().max(10_000_000),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: "BAD_JSON", message: "Invalid JSON" } }, { status: 400 });
  }
  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "Invalid order", issues: parsed.error.issues } },
      { status: 422 },
    );
  }
  const order = createPendingOrder(parsed.data.description, parsed.data.totalMinor);
  return NextResponse.json({ order }, { status: 201 });
}

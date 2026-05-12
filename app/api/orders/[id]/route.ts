import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders-store";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const order = getOrder(id);
  if (!order) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: `Order ${id} not found` } }, { status: 404 });
  }
  return NextResponse.json({ order });
}

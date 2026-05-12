import { NextResponse } from "next/server";
import { resetOrdersStore } from "@/lib/orders-store";
import { clearIdempotencyCache } from "@/lib/idempotency";

export async function POST() {
  resetOrdersStore();
  clearIdempotencyCache();
  return NextResponse.json({ ok: true, message: "Store reseeded and idempotency cache cleared" });
}

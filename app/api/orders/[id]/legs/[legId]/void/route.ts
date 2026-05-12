import { NextResponse } from "next/server";
import { voidLegPayment } from "@/lib/payments";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string; legId: string }> }) {
  const { id, legId } = await ctx.params;
  const result = voidLegPayment(id, legId);
  switch (result.kind) {
    case "voided":
      return NextResponse.json({ order: result.order });
    case "order-not-found":
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: `Order ${id} not found` } },
        { status: 404 },
      );
    case "leg-not-found":
      return NextResponse.json(
        { error: { code: "LEG_NOT_FOUND", message: `Leg ${legId} not found on order` } },
        { status: 404 },
      );
    case "invalid-state":
      return NextResponse.json(
        {
          error: {
            code: "INVALID_STATE",
            message: `Only authorized legs can be voided (current: ${result.currentStatus})`,
          },
        },
        { status: 409 },
      );
  }
}

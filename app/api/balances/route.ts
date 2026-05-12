import { NextRequest, NextResponse } from "next/server";
import { TEST_BALANCES, recommendSplit } from "@/lib/balances";

export async function GET(req: NextRequest) {
  const totalParam = req.nextUrl.searchParams.get("totalMinor");
  const totalMinor = totalParam ? Number(totalParam) : null;

  const balances = TEST_BALANCES.map((b) => ({
    type: b.type,
    label: b.label,
    hint: b.hint,
    availableMinor: Number.isFinite(b.availableMinor) ? b.availableMinor : null,
  }));

  const recommendation = totalMinor && Number.isFinite(totalMinor) && totalMinor > 0
    ? recommendSplit(totalMinor)
    : null;

  return NextResponse.json({ balances, recommendation });
}

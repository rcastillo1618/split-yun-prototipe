import type { Order, PaymentLeg, MethodType } from "./types";

function randomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function leg(
  type: MethodType,
  amountMinor: number,
  opts: { status: PaymentLeg["status"]; failureReason?: string; note?: string } = { status: "captured" },
): PaymentLeg {
  return {
    id: `leg_${randomId()}`,
    type,
    amountMinor,
    status: opts.status,
    failureReason: opts.failureReason,
    note: opts.note,
    attemptedAt: new Date().toISOString(),
  };
}

export function seedDemoData(store: Map<string, Order>): void {
  const now = Date.now();
  const minutesAgo = (n: number) => new Date(now - n * 60_000).toISOString();

  const seeded: Order[] = [
    {
      id: "ord_paid_classic",
      description: "Hand-loomed Berber rug · 1.5x2m",
      totalMinor: 120_000,
      currency: "MAD",
      status: "paid",
      createdAt: minutesAgo(60),
      paidAt: minutesAgo(58),
      legs: [
        leg("card", 70_000, { status: "captured" }),
        leg("bank_transfer", 50_000, { status: "captured" }),
      ],
    },
    {
      id: "ord_paid_three_way",
      description: "Casablanca leather pouf set",
      totalMinor: 250_000,
      currency: "MAD",
      status: "paid",
      createdAt: minutesAgo(120),
      paidAt: minutesAgo(118),
      legs: [
        leg("card", 100_000, { status: "captured" }),
        leg("wallet", 80_000, { status: "captured" }),
        leg("bank_transfer", 70_000, { status: "captured" }),
      ],
    },
    {
      id: "ord_paid_wallet_card",
      description: "Argan oil hamper · 6 bottles",
      totalMinor: 84_000,
      currency: "MAD",
      status: "paid",
      createdAt: minutesAgo(200),
      paidAt: minutesAgo(199),
      legs: [
        leg("wallet", 50_000, { status: "captured" }),
        leg("card", 34_000, { status: "captured" }),
      ],
    },
    {
      id: "ord_paid_voucher",
      description: "Tagine cookware bundle",
      totalMinor: 95_000,
      currency: "MAD",
      status: "paid",
      createdAt: minutesAgo(300),
      paidAt: minutesAgo(298),
      legs: [
        leg("card", 40_000, { status: "captured" }),
        leg("cash_voucher", 30_000, { status: "captured", note: "Voucher redeemed at Marjane Anfa kiosk" }),
        leg("wallet", 25_000, { status: "captured" }),
      ],
    },
    {
      id: "ord_paid_single",
      description: "Mint tea glasses (set of 6)",
      totalMinor: 18_000,
      currency: "MAD",
      status: "paid",
      createdAt: minutesAgo(400),
      paidAt: minutesAgo(399),
      legs: [leg("card", 18_000, { status: "captured" })],
    },
    {
      id: "ord_failed_card",
      description: "Atlas Mountains weekend retreat voucher",
      totalMinor: 180_000,
      currency: "MAD",
      status: "failed",
      createdAt: minutesAgo(80),
      failureReason: "Card leg failed: Insufficient card balance (cap is 1,000.00 MAD on Souk test cards)",
      legs: [
        leg("card", 110_000, {
          status: "failed",
          failureReason: "Insufficient card balance (cap is 1,000.00 MAD on Souk test cards)",
        }),
        leg("bank_transfer", 70_000, { status: "authorized" }),
      ],
    },
    {
      id: "ord_failed_bank",
      description: "Custom zellige tile order",
      totalMinor: 220_000,
      currency: "MAD",
      status: "failed",
      createdAt: minutesAgo(150),
      failureReason: "Bank transfer leg failed: Bank transfer rejected by issuing bank",
      legs: [
        leg("card", 100_000, { status: "authorized" }),
        leg("bank_transfer", 120_000, {
          status: "failed",
          failureReason: "Bank transfer rejected by issuing bank",
        }),
      ],
    },
    {
      id: "ord_failed_wallet",
      description: "Surf school 7-day pass · Taghazout",
      totalMinor: 140_000,
      currency: "MAD",
      status: "failed",
      createdAt: minutesAgo(220),
      failureReason: "Wallet leg failed: Wallet provider timeout",
      legs: [
        leg("wallet", 70_000, {
          status: "failed",
          failureReason: "Wallet provider timeout",
        }),
        leg("card", 70_000, { status: "authorized" }),
      ],
    },
    {
      id: "ord_pending_small",
      description: "Saffron sampler tin",
      totalMinor: 40_000,
      currency: "MAD",
      status: "pending",
      createdAt: minutesAgo(15),
      legs: [],
    },
    {
      id: "ord_pending_medium",
      description: "Marrakech medina walking tour · 4 guests",
      totalMinor: 80_000,
      currency: "MAD",
      status: "pending",
      createdAt: minutesAgo(10),
      legs: [],
    },
    {
      id: "ord_pending_souk_classic",
      description: "Hand-stitched leather bag · 'Casablanca' edition",
      totalMinor: 120_000,
      currency: "MAD",
      status: "pending",
      createdAt: minutesAgo(5),
      legs: [],
    },
    {
      id: "ord_pending_high",
      description: "Vintage Beni Ourain rug · 3x4m",
      totalMinor: 250_000,
      currency: "MAD",
      status: "pending",
      createdAt: minutesAgo(2),
      legs: [],
    },
  ];

  for (const o of seeded) {
    store.set(o.id, o);
  }
}

import type { MethodType, PayRequestLeg } from "./types";
import { wouldAuthorize } from "./simulator";

export interface MethodBalance {
  type: MethodType;
  availableMinor: number;
  label: string;
  hint: string;
}

export const TEST_BALANCES: MethodBalance[] = [
  {
    type: "card",
    availableMinor: 70_000,
    label: "BMCE Bank · Visa Debit",
    hint: "700.00 MAD available · simulator caps card legs at 1,000 MAD",
  },
  {
    type: "wallet",
    availableMinor: 50_000,
    label: "M-Wallet",
    hint: "500.00 MAD available · fails on multiples of 7 MAD",
  },
  {
    type: "bank_transfer",
    availableMinor: Number.POSITIVE_INFINITY,
    label: "Direct bank transfer",
    hint: "No balance ceiling · ~25% reject rate by issuing bank",
  },
  {
    type: "cash_voucher",
    availableMinor: Number.POSITIVE_INFINITY,
    label: "Cash voucher at Marjane",
    hint: "Always authorizes · would stay pending until kiosk redemption in production",
  },
];

export interface Recommendation {
  legs: PayRequestLeg[];
  rationale: string;
}

export function recommendSplit(totalMinor: number): Recommendation | null {
  if (totalMinor <= 0) return null;

  const card = TEST_BALANCES.find((b) => b.type === "card")!;
  const wallet = TEST_BALANCES.find((b) => b.type === "wallet")!;

  if (totalMinor <= card.availableMinor) {
    return {
      legs: [{ type: "card", amountMinor: totalMinor }],
      rationale: "Your card covers it on its own — no split needed.",
    };
  }

  let cardLeg = card.availableMinor;
  let remaining = totalMinor - cardLeg;

  if (remaining <= wallet.availableMinor) {
    let walletLeg = remaining;
    while (walletLeg > 0 && !wouldAuthorize("wallet", walletLeg).ok) {
      walletLeg -= 100;
      cardLeg += 100;
    }
    return {
      legs: [
        { type: "card", amountMinor: cardLeg },
        { type: "wallet", amountMinor: walletLeg },
      ],
      rationale: `Your card (${formatMad(cardLeg)}) plus wallet (${formatMad(walletLeg)}) covers the order. Both should authorize cleanly.`,
    };
  }

  let walletLeg = wallet.availableMinor;
  while (walletLeg > 0 && !wouldAuthorize("wallet", walletLeg).ok) {
    walletLeg -= 100;
  }
  const bankLeg = remaining - walletLeg;
  return {
    legs: [
      { type: "card", amountMinor: cardLeg },
      { type: "wallet", amountMinor: walletLeg },
      { type: "bank_transfer", amountMinor: bankLeg },
    ],
    rationale: `Card (${formatMad(cardLeg)}) + wallet (${formatMad(walletLeg)}) doesn't cover the total. Top up the remaining ${formatMad(bankLeg)} via bank transfer.`,
  };
}

function formatMad(minor: number): string {
  return `${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`;
}

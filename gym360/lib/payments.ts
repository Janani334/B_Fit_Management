export const METHOD_LABEL = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  OTHER: "Other",
} as const;

export type MethodKey = keyof typeof METHOD_LABEL;
export const METHODS = Object.keys(METHOD_LABEL) as MethodKey[];

// What to load with a membership to work out its money
export const MONEY_INCLUDE = {
  allocations: { select: { amountPaise: true, payment: { select: { status: true } } } },
  refunds: { select: { amountPaise: true } },
  adjustments: { select: { amountPaise: true } },
} as const;

type MembershipMoneyInput = {
  finalFeePaise: number;
  state: string;
  allocations: { amountPaise: number; payment: { status: string } }[];
  refunds: { amountPaise: number }[];
  adjustments: { amountPaise: number }[];
};

// Pending balance = final fee − adjustments − (valid payments − refunds)
export function membershipMoney(m: MembershipMoneyInput) {
  const paid = m.allocations
    .filter((a) => a.payment.status === "VALID")
    .reduce((sum, a) => sum + a.amountPaise, 0);
  const refunded = m.refunds.reduce((sum, r) => sum + r.amountPaise, 0);
  const adjusted = m.adjustments.reduce((sum, a) => sum + a.amountPaise, 0);
  const due = m.finalFeePaise - adjusted;
  const netPaid = paid - refunded;
  // A cancelled membership has nothing more to collect
  const balance = m.state === "CANCELLED" ? 0 : Math.max(0, due - netPaid);
  return { due, paid, refunded, adjusted, netPaid, balance };
}
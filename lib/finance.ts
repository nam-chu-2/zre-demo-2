import { getData } from "./store";

// Pinned to the seed data's current month so the demo is deterministic.
export const DEMO_MONTH = "2026-07";
const MONTH_LABELS: Record<string, string> = {
  "2026-02": "Feb",
  "2026-03": "Mar",
  "2026-04": "Apr",
  "2026-05": "May",
  "2026-06": "Jun",
  "2026-07": "Jul",
};

export function computeFinances() {
  const { transactions, tenants, properties } = getData();

  const monthly = Object.keys(MONTH_LABELS).map((month) => {
    const inMonth = transactions.filter((t) => t.date.startsWith(month));
    return {
      month: MONTH_LABELS[month],
      income: inMonth.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
      expenses: inMonth.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
    };
  });

  const thisMonth = transactions.filter((t) => t.date.startsWith(DEMO_MONTH));
  const rentCollected = thisMonth
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const expenses = thisMonth
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);

  const rentRoll = tenants.map((tenant) => {
    const payment = transactions.find(
      (t) =>
        t.tenantId === tenant.id && t.category === "rent" && t.date.startsWith(DEMO_MONTH)
    );
    const property = properties.find((p) => p.id === tenant.propertyId);
    return {
      tenantId: tenant.id,
      name: tenant.name,
      unit: tenant.unit,
      property: property?.name ?? "",
      rentAmount: tenant.rentAmount,
      status: payment ? ("paid" as const) : ("late" as const),
      paidDate: payment?.date ?? null,
    };
  });

  const recentExpenses = transactions
    .filter((t) => t.type === "expense")
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)
    .map((t) => ({
      ...t,
      property: properties.find((p) => p.id === t.propertyId)?.name ?? "",
    }));

  return {
    monthly,
    stats: {
      rentCollected,
      expenses,
      net: rentCollected - expenses,
      paidCount: rentRoll.filter((r) => r.status === "paid").length,
      totalUnitsOccupied: tenants.length,
    },
    rentRoll,
    recentExpenses,
  };
}

export type FinanceData = ReturnType<typeof computeFinances>;

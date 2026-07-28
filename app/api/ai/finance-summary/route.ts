import { NextResponse } from "next/server";
import { computeFinances } from "@/lib/finance";
import { financeSummary, withFallback } from "@/lib/claude";
import { FALLBACK_FINANCE_SUMMARY } from "@/lib/fallbacks";

export async function POST() {
  const finances = computeFinances();
  // Numbers are computed server-side; the model only writes the narrative.
  const financeJson = JSON.stringify(
    {
      currentMonth: finances.stats,
      monthlyTotals: finances.monthly,
      lateUnits: finances.rentRoll.filter((r) => r.status === "late"),
      recentExpenses: finances.recentExpenses.map((e) => ({
        date: e.date,
        amount: e.amount,
        description: e.description,
        property: e.property,
      })),
    },
    null,
    2
  );

  const { result, source } = await withFallback(
    () => financeSummary(financeJson),
    () => FALLBACK_FINANCE_SUMMARY
  );

  return NextResponse.json({ summary: result, source });
}

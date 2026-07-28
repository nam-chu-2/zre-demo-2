"use client";

import { useEffect, useState } from "react";
import { Button, Card, PageHeader, Spinner } from "@/components/ui";
import IncomeExpenseChart from "@/components/FinanceCharts";
import type { FinanceData } from "@/lib/finance";

function money(n: number): string {
  return `$${n.toLocaleString()}`;
}

export default function FinancesPage() {
  const [data, setData] = useState<FinanceData | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    fetch("/api/finances")
      .then((r) => r.json())
      .then(setData);
  }, []);

  async function generateSummary() {
    setSummarizing(true);
    try {
      const res = await fetch("/api/ai/finance-summary", { method: "POST" });
      const payload = await res.json();
      if (payload.summary) setSummary(payload.summary);
    } finally {
      setSummarizing(false);
    }
  }

  if (!data) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const { stats, monthly, rentRoll, recentExpenses } = data;

  return (
    <div className="pb-10">
      <PageHeader
        title="Finances"
        subtitle="July 2026 · all properties"
      >
        <Button onClick={generateSummary} disabled={summarizing}>
          {summarizing ? (
            <>
              <Spinner className="border-white/40 border-t-white" /> Analyzing…
            </>
          ) : (
            <>✨ Generate AI summary</>
          )}
        </Button>
      </PageHeader>

      <div className="space-y-4 px-8">
        {/* Stat tiles */}
        <div className="grid grid-cols-4 gap-4">
          <StatTile label="Rent collected (Jul)" value={money(stats.rentCollected)} />
          <StatTile label="Expenses (Jul)" value={money(stats.expenses)} />
          <StatTile
            label="Net income (Jul)"
            value={money(stats.net)}
            accent={stats.net >= 0 ? "text-emerald-700" : "text-red-700"}
          />
          <StatTile
            label="Collection rate"
            value={`${stats.paidCount}/${stats.totalUnitsOccupied} units`}
            sub={`${Math.round((stats.paidCount / stats.totalUnitsOccupied) * 100)}% collected`}
          />
        </div>

        {/* AI summary */}
        {summary && (
          <Card className="border-indigo-100 bg-indigo-50/50 p-5">
            <div className="text-sm font-semibold text-indigo-900">
              ✨ AI Monthly Summary
            </div>
            <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {summary}
            </div>
          </Card>
        )}

        {/* Chart */}
        <Card className="p-5">
          <div className="mb-3 text-sm font-semibold text-slate-900">
            Income vs. expenses — last 6 months
          </div>
          <IncomeExpenseChart data={monthly} />
        </Card>

        <div className="grid grid-cols-2 gap-4">
          {/* Rent roll */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
              July rent roll
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-2 font-semibold">Tenant</th>
                  <th className="px-2 py-2 font-semibold">Unit</th>
                  <th className="px-2 py-2 text-right font-semibold">Rent</th>
                  <th className="px-5 py-2 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rentRoll.map((row) => (
                  <tr key={row.tenantId} className="border-t border-slate-50">
                    <td className="px-5 py-2 text-slate-800">{row.name}</td>
                    <td className="px-2 py-2 text-slate-500">{row.unit}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-slate-800">
                      {money(row.rentAmount)}
                    </td>
                    <td className="px-5 py-2 text-right">
                      {row.status === "paid" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          ✓ Paid {row.paidDate?.slice(8)}
                          {row.paidDate ? "/" + row.paidDate.slice(5, 7) : ""}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          ⚠ Late
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Recent expenses */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
              Recent expenses
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-2 font-semibold">Date</th>
                  <th className="px-2 py-2 font-semibold">Description</th>
                  <th className="px-5 py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.map((tx) => (
                  <tr key={tx.id} className="border-t border-slate-50">
                    <td className="px-5 py-2 whitespace-nowrap text-slate-500">
                      {tx.date.slice(5)}
                    </td>
                    <td className="px-2 py-2 text-slate-800">
                      {tx.description}
                      <span className="block text-[11px] text-slate-400">{tx.property}</span>
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-slate-800">
                      {money(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  accent = "text-slate-900",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${accent}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </Card>
  );
}

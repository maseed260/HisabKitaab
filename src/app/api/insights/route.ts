import { NextResponse } from "next/server";
import { listEntries } from "@/lib/server-db";

export async function GET() {
  const entries = listEntries();
  let income = 0;
  let expense = 0;
  let investment = 0;
  const byCategory: Record<string, number> = {};
  const byInvestment: Record<string, number> = {};
  const months = new Set<string>();

  for (const e of entries) {
    months.add(e.month);
    if (e.type === "income") income += e.amount;
    else if (e.type === "expense") {
      expense += e.amount;
      byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
    } else if (e.type === "investment") {
      investment += e.amount;
      byInvestment[e.category] = (byInvestment[e.category] ?? 0) + e.amount;
    }
  }

  return NextResponse.json({
    activeMonths: [...months].sort(),
    totals: {
      income,
      expense,
      investment,
      remaining: income - expense - investment,
    },
    byCategory,
    byInvestment,
  });
}

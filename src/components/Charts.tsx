"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "@/lib/utils";

export interface MonthlyDatum {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  investment: number;
}

export function MonthlyBarChart({
  data,
  activeMonthKey,
}: {
  data: MonthlyDatum[];
  activeMonthKey?: string;
}) {
  return (
    <div className="h-[220px] w-full min-w-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickFormatter={(v: number) => (v === 0 ? "₹0" : `₹${Math.round(v / 1000)}k`)}
          />
          <Tooltip
            cursor={{ fill: "var(--background)", opacity: 0.6 }}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "10px",
              fontSize: "12px",
              color: "var(--foreground)",
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Bar dataKey="income" name="Income" radius={[4, 4, 0, 0]} maxBarSize={22}>
            {data.map((entry) => (
              <Cell
                key={entry.monthKey}
                fill="var(--success)"
                fillOpacity={!activeMonthKey || entry.monthKey === activeMonthKey ? 0.92 : 0.4}
              />
            ))}
          </Bar>
          <Bar dataKey="expense" name="Spent" radius={[4, 4, 0, 0]} maxBarSize={22}>
            {data.map((entry) => (
              <Cell
                key={entry.monthKey}
                fill="var(--chart-4)"
                fillOpacity={!activeMonthKey || entry.monthKey === activeMonthKey ? 0.92 : 0.4}
              />
            ))}
          </Bar>
          <Bar dataKey="investment" name="Invested" radius={[4, 4, 0, 0]} maxBarSize={22}>
            {data.map((entry) => (
              <Cell
                key={entry.monthKey}
                fill="var(--chart-2)"
                fillOpacity={!activeMonthKey || entry.monthKey === activeMonthKey ? 0.92 : 0.4}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface SliceDatum {
  name: string;
  value: number;
  color: string;
}

export function CategoryDonutChart({
  data,
  centerLabel,
  total,
}: {
  data: SliceDatum[];
  centerLabel: string;
  total: number;
}) {
  const nonZero = data.filter((d) => d.value > 0);
  const displayData =
    nonZero.length > 0 ? nonZero : [{ name: "Empty", value: 1, color: "var(--border)" }];

  return (
    <div className="relative h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={displayData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={64}
            outerRadius={88}
            paddingAngle={nonZero.length > 1 ? 2 : 0}
            stroke="none"
          >
            {displayData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          {nonZero.length > 0 && (
            <Tooltip
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "10px",
                fontSize: "12px",
                color: "var(--foreground)",
              }}
              formatter={(value) => formatINR(Number(value ?? 0))}
            />
          )}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs text-[var(--muted-foreground)]">{centerLabel}</span>
        <span className="text-lg font-semibold tabular">{formatINR(total)}</span>
      </div>
    </div>
  );
}

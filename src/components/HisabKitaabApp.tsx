"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  LogOut,
  PieChart as PieChartIcon,
  Plus,
  RotateCcw,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  CATEGORY_SCHEMA,
  CHART_SERIES_COLORS,
  DEFAULT_TARGETS,
  SEED_MONTHS,
  SEED_TRANSACTIONS,
  type EntryType,
  type TargetsConfig,
  type Transaction,
} from "@/lib/schema";
import {
  loadLocalEntries,
  loadLocalTargets,
  resetLocalData,
  saveLocalEntries,
  saveLocalTargets,
} from "@/lib/store";
import {
  cn,
  formatINR,
  formatMonthLabel,
  formatShortDate,
  shiftMonthKey,
} from "@/lib/utils";
import { CategoryDonutChart, MonthlyBarChart } from "@/components/Charts";
import { AddEntryModal, SetIncomeModal } from "@/components/Modals";
import { AuthGate } from "@/components/AuthGate";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  deleteTransaction,
  fetchUserData,
  insertTransaction,
  replaceMonthlyIncome,
  upsertTarget,
} from "@/lib/supabase/repo";

type TabId = "overview" | "breakdown" | "entries" | "insights";

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", shortLabel: "Overview", icon: LayoutGrid },
  { id: "breakdown", label: "Budgets & breakdown", shortLabel: "Budgets", icon: PieChartIcon },
  { id: "entries", label: "Entries", shortLabel: "Entries", icon: List },
  { id: "insights", label: "Insights", shortLabel: "Insights", icon: TrendingUp },
];

function computeMonthTotals(
  entries: Transaction[],
  monthKey: string,
  targets: TargetsConfig
) {
  let income = 0;
  let expense = 0;
  let investment = 0;
  let count = 0;
  const byCategory: Record<string, number> = {};
  const byInvestment: Record<string, number> = {};

  for (const e of entries) {
    if (e.month !== monthKey) continue;
    count++;
    if (e.type === "income") income += e.amount;
    else if (e.type === "expense") {
      expense += e.amount;
      byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
    } else if (e.type === "investment") {
      investment += e.amount;
      byInvestment[e.category] = (byInvestment[e.category] ?? 0) + e.amount;
    }
  }

  return {
    income,
    expense,
    investment,
    remaining: income - expense - investment,
    count,
    byCategory,
    byInvestment,
    totalExpBudget: Object.values(targets.expense).reduce((a, b) => a + b, 0),
    totalInvTarget: Object.values(targets.investment).reduce((a, b) => a + b, 0),
  };
}

function DeltaPill({
  current,
  previous,
  invertGood = false,
}: {
  current: number;
  previous: number;
  invertGood?: boolean;
}) {
  if (!previous || previous <= 0 || current <= 0) return null;
  const diff = current - previous;
  if (diff === 0) {
    return (
      <span className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-xs tabular text-[var(--muted-foreground)]">
        0%
      </span>
    );
  }
  const pct = Math.round((diff / previous) * 100);
  const isGood = invertGood ? diff < 0 : diff > 0;
  return (
    <span
      className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-xs font-medium tabular"
      style={{ color: isGood ? "var(--success)" : "var(--error)" }}
    >
      {diff > 0 ? "+" : ""}
      {pct}%
    </span>
  );
}

export function HisabKitaabApp() {
  const [hydrated, setHydrated] = useState(false);
  const [supabaseEnabled] = useState(() => isSupabaseConfigured());
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("overview");
  const [monthKey, setMonthKey] = useState("2026-12");
  const [entries, setEntries] = useState<Transaction[]>(SEED_TRANSACTIONS);
  const [targets, setTargets] = useState<TargetsConfig>(DEFAULT_TARGETS);
  const [breakdownMode, setBreakdownMode] = useState<"expense" | "investment">("expense");

  // Entries filters
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | EntryType>("all");
  const [filterCategory, setFilterCategory] = useState("all");

  // Modals & toast
  const [addOpen, setAddOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseEnabled) {
      setEntries(loadLocalEntries());
      setTargets(loadLocalTargets());
      setHydrated(true);
      setAuthReady(true);
      return;
    }

    const supabase = createClient();
    let active = true;

    const loadCloud = async (uid: string, email: string | null) => {
      if (!active) return;
      setUserId(uid);
      setUserEmail(email);
      setSyncError(null);
      try {
        const data = await fetchUserData(supabase);
        if (!active) return;
        setEntries(data.entries);
        setTargets(data.targets);
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Could not load Supabase tables yet.";
        setSyncError(msg);
      } finally {
        if (active) {
          setHydrated(true);
          setAuthReady(true);
        }
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (data.user) {
        void loadCloud(data.user.id, data.user.email ?? null);
      } else {
        setUserId(null);
        setUserEmail(null);
        setAuthReady(true);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setDemoMode(false);
        void loadCloud(session.user.id, session.user.email ?? null);
      } else {
        setUserId(null);
        setUserEmail(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabaseEnabled]);

  useEffect(() => {
    if (!hydrated || userId) return;
    saveLocalEntries(entries);
  }, [entries, hydrated, userId]);

  useEffect(() => {
    if (!hydrated || userId) return;
    saveLocalTargets(targets);
  }, [targets, hydrated, userId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const prevMonthKey = shiftMonthKey(monthKey, -1);

  const monthTotals = useMemo(
    () => computeMonthTotals(entries, monthKey, targets),
    [entries, monthKey, targets]
  );

  const prevTotals = useMemo(
    () => computeMonthTotals(entries, prevMonthKey, targets),
    [entries, prevMonthKey, targets]
  );

  const allMonthsList = useMemo(() => {
    const keys = new Set<string>([...SEED_MONTHS, monthKey]);
    for (const e of entries) keys.add(e.month);
    return [...keys].sort().slice(-6);
  }, [entries, monthKey]);

  const monthlySeries = useMemo(
    () =>
      allMonthsList.map((mk) => {
        const t = computeMonthTotals(entries, mk, targets);
        return {
          monthKey: mk,
          label: formatMonthLabel(mk, "short").split(" ")[0],
          income: t.income,
          expense: t.expense,
          investment: t.investment,
        };
      }),
    [allMonthsList, entries, targets]
  );

  const allTime = useMemo(() => {
    let income = 0;
    let expense = 0;
    let investment = 0;
    const byCategory: Record<string, number> = {};
    const byInvestment: Record<string, number> = {};
    const activeMonths = new Set<string>();

    for (const e of entries) {
      activeMonths.add(e.month);
      if (e.type === "income") income += e.amount;
      else if (e.type === "expense") {
        expense += e.amount;
        byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
      } else if (e.type === "investment") {
        investment += e.amount;
        byInvestment[e.category] = (byInvestment[e.category] ?? 0) + e.amount;
      }
    }

    const monthCount = Math.max(1, activeMonths.size);
    return {
      income,
      expense,
      investment,
      remaining: income - expense - investment,
      byCategory,
      byInvestment,
      monthCount,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((e) => e.month === monthKey)
      .filter((e) => filterType === "all" || e.type === filterType)
      .filter((e) => filterCategory === "all" || e.category === filterCategory)
      .filter(
        (e) =>
          !q ||
          e.subcategory.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.note ?? "").toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [entries, monthKey, filterType, filterCategory, search]);

  const handleAddEntry = async (payload: {
    type: EntryType;
    category: string;
    subcategory: string;
    amount: number;
    date: string;
    note?: string;
  }) => {
    if (userId && supabaseEnabled) {
      try {
        const supabase = createClient();
        const created = await insertTransaction(supabase, userId, payload);
        setEntries((prev) => [created, ...prev]);
        setMonthKey(created.month);
        showToast(`Saved ${formatINR(created.amount)} under ${created.subcategory}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to save entry");
      }
      return;
    }

    const created: Transaction = {
      ...payload,
      id: typeof crypto !== "undefined" ? crypto.randomUUID() : String(Date.now()),
      month: payload.date.slice(0, 7),
    };
    setEntries((prev) => [created, ...prev]);
    setMonthKey(created.month);
    showToast(`Saved ${formatINR(created.amount)} under ${created.subcategory}`);
  };

  const handleDeleteEntry = async (id: string) => {
    if (userId && supabaseEnabled) {
      try {
        const supabase = createClient();
        await deleteTransaction(supabase, id);
        setEntries((prev) => prev.filter((e) => e.id !== id));
        showToast("Entry deleted");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to delete entry");
      }
      return;
    }
    setEntries((prev) => prev.filter((e) => e.id !== id));
    showToast("Entry deleted");
  };

  const handleSaveIncome = async (salary: number, other: number) => {
    if (userId && supabaseEnabled) {
      try {
        const supabase = createClient();
        const inserted = await replaceMonthlyIncome(
          supabase,
          userId,
          monthKey,
          salary,
          other
        );
        setEntries((prev) => [
          ...inserted,
          ...prev.filter((e) => !(e.month === monthKey && e.type === "income")),
        ]);
        showToast(
          `Saved ${formatINR(salary + other)} income for ${formatMonthLabel(monthKey, "short")}`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to save income");
      }
      return;
    }

    setEntries((prev) => {
      const kept = prev.filter((e) => !(e.month === monthKey && e.type === "income"));
      const next: Transaction[] = [];
      if (salary > 0) {
        next.push({
          id: typeof crypto !== "undefined" ? crypto.randomUUID() : `${Date.now()}-s`,
          month: monthKey,
          type: "income",
          category: "Salary",
          subcategory: "Monthly salary",
          amount: salary,
          date: `${monthKey}-01`,
          note: `${formatMonthLabel(monthKey, "short")} salary`,
        });
      }
      if (other > 0) {
        next.push({
          id: typeof crypto !== "undefined" ? crypto.randomUUID() : `${Date.now()}-o`,
          month: monthKey,
          type: "income",
          category: "Other income",
          subcategory: "Freelance",
          amount: other,
          date: `${monthKey}-01`,
          note: `${formatMonthLabel(monthKey, "short")} extra income`,
        });
      }
      return [...next, ...kept];
    });
    showToast(`Saved ${formatINR(salary + other)} income for ${formatMonthLabel(monthKey, "short")}`);
  };

  const getMonthIncomeSplit = (mk: string) => {
    const salary = entries
      .filter((e) => e.month === mk && e.type === "income" && e.category === "Salary")
      .reduce((acc, e) => acc + e.amount, 0);
    const other = entries
      .filter((e) => e.month === mk && e.type === "income" && e.category !== "Salary")
      .reduce((acc, e) => acc + e.amount, 0);
    return { salary, other };
  };

  const handleTargetChange = (
    kind: "expense" | "investment",
    category: string,
    raw: string
  ) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    setTargets((prev) => ({
      ...prev,
      [kind]: { ...prev[kind], [category]: val },
    }));
    if (userId && supabaseEnabled) {
      const supabase = createClient();
      void upsertTarget(supabase, userId, kind, category, val).catch((err) => {
        showToast(err instanceof Error ? err.message : "Failed to save target");
      });
    }
  };

  const handleSignOut = async () => {
    if (!supabaseEnabled) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    setDemoMode(false);
    setEntries(SEED_TRANSACTIONS);
    setTargets(DEFAULT_TARGETS);
    showToast("Signed out");
  };

  const handleResetDemo = () => {
    const next = resetLocalData();
    setEntries(next.entries);
    setTargets(next.targets);
    setMonthKey("2026-12");
    setSearch("");
    setFilterType("all");
    setFilterCategory("all");
    showToast("Reset to sample data");
  };

  const spentPctOfIncome =
    monthTotals.income > 0
      ? Math.min(100, (monthTotals.expense / monthTotals.income) * 100)
      : 0;
  const investPctOfIncome =
    monthTotals.income > 0
      ? Math.min(100 - spentPctOfIncome, (monthTotals.investment / monthTotals.income) * 100)
      : 0;

  const invGoalPct =
    monthTotals.totalInvTarget > 0
      ? Math.min(100, Math.round((monthTotals.investment / monthTotals.totalInvTarget) * 100))
      : 0;

  const activeTitle = NAV_ITEMS.find((n) => n.id === tab)?.label ?? "Overview";

  const currentIncomeSplit = getMonthIncomeSplit(monthKey);

  if (supabaseEnabled && !authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--background)] text-xs text-[var(--muted-foreground)]">
        Connecting to Supabase...
      </div>
    );
  }

  if (supabaseEnabled && !userId && !demoMode) {
    return (
      <AuthGate
        onContinueLocal={() => {
          setEntries(loadLocalEntries());
          setTargets(loadLocalTargets());
          setHydrated(true);
          setDemoMode(true);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-dvh w-full bg-[var(--background)] text-[var(--foreground)]">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col justify-between border-r border-[var(--border)] bg-[var(--card)] p-4 md:flex">
        <div className="space-y-6">
          <div className="flex h-8 items-center gap-2.5 px-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">HisabKitaab</span>
          </div>

          <div className="space-y-1">
            <div className="px-2 pb-1 text-xs text-[var(--muted-foreground)]">Views</div>
            <nav className="space-y-0.5" aria-label="Main navigation">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={cn(
                      "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                      active
                        ? "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-sm"
                        : "border border-transparent text-[var(--muted-foreground)] hover:bg-[var(--background)]/60 hover:text-[var(--foreground)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Sidebar Snapshot */}
        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">{formatMonthLabel(monthKey, "long")}</span>
              <span className="tabular text-[var(--muted-foreground)]">
                {monthTotals.count}
              </span>
            </div>
            <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--card)]">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${spentPctOfIncome}%`, background: "var(--chart-4)" }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${investPctOfIncome}%`, background: "var(--chart-2)" }}
              />
            </div>
            <div className="text-xs text-[var(--muted-foreground)] tabular">
              {monthTotals.income > 0
                ? `${Math.round(investPctOfIncome)}% invested · ${Math.round(spentPctOfIncome)}% spent`
                : "No income set yet"}
            </div>
          </div>

          {userId ? (
            <div className="space-y-2">
              <div className="truncate px-1 text-xs text-[var(--muted-foreground)]" title={userEmail ?? ""}>
                Synced · {userEmail ?? "Account"}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset sample data
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--card)]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] md:hidden">
              <Wallet className="h-3.5 w-3.5" />
            </div>
            <h1 className="truncate text-sm font-semibold">{activeTitle}</h1>
          </div>

          {tab !== "insights" ? (
            <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--background)] p-0.5">
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
                aria-label="Previous month"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--card)] hover:text-[var(--foreground)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="whitespace-nowrap px-2.5 text-xs font-medium tabular">
                {formatMonthLabel(monthKey, "short")}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
                aria-label="Next month"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--card)] hover:text-[var(--foreground)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <span className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-xs text-[var(--muted-foreground)] whitespace-nowrap">
              All months
            </span>
          )}
        </header>

        {/* Scrollable Content (natural document scroll + bottom safe area on iPhone) */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-5 p-4 pb-24 sm:p-6 md:pb-8">
          {syncError && (
            <div className="surface-card rounded-2xl border-[var(--error)]/40 p-4 text-xs">
              <div className="font-semibold" style={{ color: "var(--error)" }}>
                Supabase table setup needed
              </div>
              <p className="mt-1 text-[var(--muted-foreground)]">
                Run <code>supabase/schema.sql</code> in your Supabase SQL Editor, then refresh. Details: {syncError}
              </p>
            </div>
          )}
          {/* Local Mode Notice */}
          {tab === "overview" && monthTotals.income === 0 && (
            <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
              <div className="min-w-0">
                <div className="text-sm font-semibold">
                  No income logged for {formatMonthLabel(monthKey, "long")} yet
                </div>
                <div className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                  Set salary or copy it from {formatMonthLabel(prevMonthKey, "short")} to track savings rate and leftover cash.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomeOpen(true)}
                className="h-9 shrink-0 rounded-lg bg-[var(--primary)] px-4 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
              >
                Set {formatMonthLabel(monthKey, "short").split(" ")[0]} income
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
                <div className="surface-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      Income
                    </span>
                    <button
                      type="button"
                      onClick={() => setIncomeOpen(true)}
                      className="text-xs font-medium text-[var(--link)] hover:underline"
                    >
                      {monthTotals.income > 0 ? "Edit" : "Set"}
                    </button>
                  </div>
                  <div className="text-xl font-semibold tracking-tight tabular sm:text-2xl">
                    {formatINR(monthTotals.income)}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <DeltaPill
                      current={monthTotals.income}
                      previous={prevTotals.income}
                    />
                    <span className="truncate">
                      {monthTotals.income > 0
                        ? `vs ${formatMonthLabel(prevMonthKey, "short").split(" ")[0]}`
                        : "Not set"}
                    </span>
                  </div>
                </div>

                <div className="surface-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      Spent
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)]">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="text-xl font-semibold tracking-tight tabular sm:text-2xl">
                    {formatINR(monthTotals.expense)}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <DeltaPill
                      current={monthTotals.expense}
                      previous={prevTotals.expense}
                      invertGood
                    />
                    <span className="truncate tabular">
                      {monthTotals.income > 0
                        ? `${Math.round((monthTotals.expense / monthTotals.income) * 100)}% of income`
                        : `Target ${formatINR(monthTotals.totalExpBudget)}`}
                    </span>
                  </div>
                </div>

                <div className="surface-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      Invested
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--chart-2)]">
                      <TrendingUp className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="text-xl font-semibold tracking-tight tabular sm:text-2xl">
                    {formatINR(monthTotals.investment)}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <DeltaPill
                      current={monthTotals.investment}
                      previous={prevTotals.investment}
                    />
                    <span className="truncate tabular">{invGoalPct}% of goal</span>
                  </div>
                </div>

                <div className="surface-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      Leftover cash
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--success)]">
                      <Wallet className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div
                    className="text-xl font-semibold tracking-tight tabular sm:text-2xl"
                    style={{
                      color:
                        monthTotals.remaining < 0
                          ? "var(--error)"
                          : "var(--foreground)",
                    }}
                  >
                    {formatINR(monthTotals.remaining)}
                  </div>
                  <div className="truncate text-xs text-[var(--muted-foreground)]">
                    {monthTotals.remaining >= 0
                      ? "Unallocated balance"
                      : "Exceeds income"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <section className="surface-card rounded-2xl p-4 sm:p-5 xl:col-span-2 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">
                        Income vs spent vs invested
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                        Monthly comparison across recent months
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" />
                        Income
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-4)]" />
                        Spent
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-2)]" />
                        Invested
                      </span>
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                    <MonthlyBarChart
                      data={monthlySeries}
                      activeMonthKey={monthKey}
                    />
                  </div>
                </section>

                <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div>
                      <h2 className="text-sm font-semibold">Investment goals</h2>
                      <p className="mt-0.5 text-xs tabular text-[var(--muted-foreground)]">
                        {formatINR(monthTotals.investment)} of{" "}
                        {formatINR(monthTotals.totalInvTarget)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBreakdownMode("investment");
                        setTab("breakdown");
                      }}
                      className="text-xs font-medium text-[var(--link)] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div>
                    {Object.keys(CATEGORY_SCHEMA.investment).map((cat) => {
                      const val = monthTotals.byInvestment[cat] ?? 0;
                      const goal = targets.investment[cat] ?? 0;
                      const pct = goal > 0 ? (val / goal) * 100 : 0;
                      const hit = goal > 0 && val >= goal;
                      return (
                        <div
                          key={cat}
                          className="space-y-1.5 border-b border-[var(--border)] py-2.5 last:border-b-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium">{cat}</span>
                            <span className="shrink-0 tabular">
                              <span className="font-semibold">{formatINR(val)}</span>{" "}
                              <span className="text-[var(--muted-foreground)]">
                                / {formatINR(goal)}
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                background: hit ? "var(--success)" : "var(--chart-2)",
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="tabular text-[var(--muted-foreground)]">
                              {Math.round(pct)}% of goal
                            </span>
                            <span
                              className="font-medium"
                              style={{ color: hit ? "var(--success)" : "var(--chart-2)" }}
                            >
                              {hit ? "Goal met" : `${formatINR(goal - val)} to go`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                  <div>
                    <h2 className="text-sm font-semibold">
                      Spending breakdown · {formatMonthLabel(monthKey, "short")}
                    </h2>
                    <p className="mt-0.5 text-xs tabular text-[var(--muted-foreground)]">
                      {formatINR(monthTotals.expense)} spent against{" "}
                      {formatINR(monthTotals.totalExpBudget)} monthly budget
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBreakdownMode("expense");
                      setTab("breakdown");
                    }}
                    className="text-xs font-medium text-[var(--link)] hover:underline"
                  >
                    Edit budgets
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
                  {Object.keys(CATEGORY_SCHEMA.expense)
                    .map((cat) => ({
                      cat,
                      spent: monthTotals.byCategory[cat] ?? 0,
                      target: targets.expense[cat] ?? 0,
                    }))
                    .sort((a, b) => b.spent - a.spent)
                    .map((row, idx) => {
                      const pct = row.target > 0 ? (row.spent / row.target) * 100 : 0;
                      const over = row.target > 0 && row.spent > row.target;
                      const barCol = over
                        ? "var(--error)"
                        : CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length];
                      const statusText = over
                        ? `Over ${formatINR(row.spent - row.target)}`
                        : pct >= 85
                          ? `${formatINR(row.target - row.spent)} left`
                          : `${formatINR(row.target - row.spent)} under`;
                      const statusColor = over
                        ? "var(--error)"
                        : pct >= 85
                          ? "var(--warning)"
                          : "var(--success)";
                      return (
                        <div
                          key={row.cat}
                          className="space-y-2 border-b border-[var(--border)] py-3 last:border-b-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ background: barCol }}
                              />
                              <span className="truncate font-medium">{row.cat}</span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 tabular">
                              <span className="font-semibold">{formatINR(row.spent)}</span>
                              <span className="text-[var(--muted-foreground)]">
                                / {formatINR(row.target)}
                              </span>
                            </div>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--background)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, pct)}%`, background: barCol }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="tabular text-[var(--muted-foreground)]">
                              {Math.round(pct)}% used
                            </span>
                            <span className="font-medium" style={{ color: statusColor }}>
                              {statusText}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: BUDGETS & BREAKDOWN */}
          {tab === "breakdown" && (
            <>
              <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-6 text-xs">
                  <div>
                    <div className="text-[var(--muted-foreground)]">
                      Income ({formatMonthLabel(monthKey, "short")})
                    </div>
                    <div className="mt-0.5 text-base font-semibold tabular">
                      {formatINR(monthTotals.income)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--muted-foreground)]">Expense budget</div>
                    <div className="mt-0.5 text-base font-semibold tabular">
                      {formatINR(monthTotals.totalExpBudget)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--muted-foreground)]">Investment goal</div>
                    <div
                      className="mt-0.5 text-base font-semibold tabular"
                      style={{ color: "var(--chart-2)" }}
                    >
                      {formatINR(monthTotals.totalInvTarget)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--muted-foreground)]">Planned buffer</div>
                    <div
                      className="mt-0.5 text-base font-semibold tabular"
                      style={{
                        color:
                          monthTotals.income -
                            monthTotals.totalExpBudget -
                            monthTotals.totalInvTarget <
                          0
                            ? "var(--error)"
                            : "var(--success)",
                      }}
                    >
                      {formatINR(
                        monthTotals.income -
                          monthTotals.totalExpBudget -
                          monthTotals.totalInvTarget
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIncomeOpen(true)}
                  className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-medium hover:bg-[var(--card)]"
                >
                  {monthTotals.income > 0 ? "Edit income" : "Set income"}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
                <section className="surface-card rounded-2xl p-5 xl:col-span-2 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Category share</h2>
                    <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--background)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setBreakdownMode("expense")}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-medium",
                          breakdownMode === "expense"
                            ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                            : "text-[var(--muted-foreground)]"
                        )}
                      >
                        Expenses
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownMode("investment")}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-medium",
                          breakdownMode === "investment"
                            ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                            : "text-[var(--muted-foreground)]"
                        )}
                      >
                        Investments
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const isExp = breakdownMode === "expense";
                    const map = isExp
                      ? monthTotals.byCategory
                      : monthTotals.byInvestment;
                    const total = isExp
                      ? monthTotals.expense
                      : monthTotals.investment;
                    const slices = Object.keys(CATEGORY_SCHEMA[breakdownMode])
                      .map((name, idx) => ({
                        name,
                        value: map[name] ?? 0,
                        color: CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length],
                      }))
                      .sort((a, b) => b.value - a.value);

                    return (
                      <>
                        <CategoryDonutChart
                          data={slices}
                          centerLabel={isExp ? "Total spent" : "Total invested"}
                          total={total}
                        />
                        <div>
                          {slices.map((s) => (
                            <div
                              key={s.name}
                              className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-2 text-xs last:border-b-0"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                  style={{ background: s.color }}
                                />
                                <span className="truncate font-medium">{s.name}</span>
                              </div>
                              <div className="flex shrink-0 items-center gap-3 tabular">
                                <span className="font-semibold">{formatINR(s.value)}</span>
                                <span className="w-8 text-right text-[var(--muted-foreground)]">
                                  {total > 0 ? Math.round((s.value / total) * 100) : 0}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </section>

                <div className="space-y-4 xl:col-span-3">
                  <section className="surface-card rounded-2xl p-5 space-y-1">
                    <div className="flex items-center justify-between pb-2">
                      <div>
                        <h2 className="text-sm font-semibold">
                          Monthly expense targets
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          Caps per category to catch overspending early
                        </p>
                      </div>
                      <span className="text-xs font-semibold tabular text-[var(--muted-foreground)]">
                        {formatINR(monthTotals.totalExpBudget)}
                      </span>
                    </div>
                    {Object.keys(CATEGORY_SCHEMA.expense).map((cat) => {
                      const spent = monthTotals.byCategory[cat] ?? 0;
                      const goal = targets.expense[cat] ?? 0;
                      const over = goal > 0 && spent > goal;
                      const pct = goal > 0 ? (spent / goal) * 100 : 0;
                      return (
                        <div
                          key={cat}
                          className="space-y-2 border-b border-[var(--border)] py-3 last:border-b-0"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold">{cat}</div>
                              <div className="mt-0.5 text-xs tabular text-[var(--muted-foreground)]">
                                {formatINR(spent)} spent ·{" "}
                                <span
                                  className="font-medium"
                                  style={{
                                    color: over ? "var(--error)" : "var(--success)",
                                  }}
                                >
                                  {over
                                    ? `Over ${formatINR(spent - goal)}`
                                    : `${formatINR(goal - spent)} under`}
                                </span>
                              </div>
                            </div>
                            <label className="flex shrink-0 items-center gap-1.5">
                              <span className="text-xs text-[var(--muted-foreground)]">
                                ₹
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="500"
                                value={goal}
                                onChange={(e) =>
                                  handleTargetChange("expense", cat, e.target.value)
                                }
                                className="h-8 w-24 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-right text-xs font-semibold tabular"
                              />
                            </label>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                background: over ? "var(--error)" : "var(--chart-4)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </section>

                  <section className="surface-card rounded-2xl p-5 space-y-1">
                    <div className="flex items-center justify-between pb-2">
                      <div>
                        <h2 className="text-sm font-semibold">
                          Monthly investment targets
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          Monthly goal across mutual funds, ETFs, and US stocks
                        </p>
                      </div>
                      <span
                        className="text-xs font-semibold tabular"
                        style={{ color: "var(--chart-2)" }}
                      >
                        {formatINR(monthTotals.totalInvTarget)}
                      </span>
                    </div>
                    {Object.keys(CATEGORY_SCHEMA.investment).map((cat) => {
                      const val = monthTotals.byInvestment[cat] ?? 0;
                      const goal = targets.investment[cat] ?? 0;
                      const hit = goal > 0 && val >= goal;
                      const pct = goal > 0 ? (val / goal) * 100 : 0;
                      return (
                        <div
                          key={cat}
                          className="space-y-2 border-b border-[var(--border)] py-3 last:border-b-0"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold">{cat}</div>
                              <div className="mt-0.5 text-xs tabular text-[var(--muted-foreground)]">
                                {formatINR(val)} invested ·{" "}
                                <span
                                  className="font-medium"
                                  style={{
                                    color: hit ? "var(--success)" : "var(--chart-2)",
                                  }}
                                >
                                  {hit
                                    ? "Goal met"
                                    : `${formatINR(goal - val)} to go`}
                                </span>
                              </div>
                            </div>
                            <label className="flex shrink-0 items-center gap-1.5">
                              <span className="text-xs text-[var(--muted-foreground)]">
                                ₹
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="500"
                                value={goal}
                                onChange={(e) =>
                                  handleTargetChange("investment", cat, e.target.value)
                                }
                                className="h-8 w-24 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-right text-xs font-semibold tabular"
                              />
                            </label>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                background: hit ? "var(--success)" : "var(--chart-2)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </section>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: ENTRIES */}
          {tab === "entries" && (
            <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">
                    Entries · {formatMonthLabel(monthKey, "short")}
                  </h2>
                  <p className="mt-0.5 text-xs tabular text-[var(--muted-foreground)]">
                    {filteredEntries.length}{" "}
                    {filteredEntries.length === 1 ? "entry" : "entries"} · total{" "}
                    {formatINR(
                      filteredEntries.reduce((acc, e) => acc + e.amount, 0)
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add entry
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Search items or notes"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-xs focus:border-[var(--primary)] focus:outline-none"
                />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as "all" | EntryType)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-xs"
                >
                  <option value="all">All types</option>
                  <option value="expense">Expenses</option>
                  <option value="investment">Investments</option>
                  <option value="income">Income</option>
                </select>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-xs"
                >
                  <option value="all">All categories</option>
                  {[
                    ...Object.keys(CATEGORY_SCHEMA.expense),
                    ...Object.keys(CATEGORY_SCHEMA.investment),
                    ...Object.keys(CATEGORY_SCHEMA.income),
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--muted-foreground)]">
                  No entries for {formatMonthLabel(monthKey, "short")}. Tap{" "}
                  <strong>Add entry</strong> to log one.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-left text-[var(--muted-foreground)]">
                          <th className="py-2.5 pr-4 font-medium">Date</th>
                          <th className="py-2.5 pr-4 font-medium">Item</th>
                          <th className="py-2.5 pr-4 font-medium">Category</th>
                          <th className="py-2.5 pr-4 font-medium">Type</th>
                          <th className="py-2.5 pr-4 text-right font-medium">
                            Amount
                          </th>
                          <th className="w-10 py-2.5" />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEntries.map((e) => {
                          const color =
                            e.type === "income"
                              ? "var(--success)"
                              : e.type === "investment"
                                ? "var(--chart-2)"
                                : "var(--foreground)";
                          const prefix =
                            e.type === "income"
                              ? "+"
                              : e.type === "expense"
                                ? "−"
                                : "";
                          return (
                            <tr
                              key={e.id}
                              className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--background)]/70"
                            >
                              <td className="whitespace-nowrap py-3 pr-4 tabular text-[var(--muted-foreground)]">
                                {formatShortDate(e.date)}
                              </td>
                              <td className="py-3 pr-4">
                                <div className="font-semibold">{e.subcategory}</div>
                                {e.note && (
                                  <div className="max-w-[260px] truncate text-[var(--muted-foreground)]">
                                    {e.note}
                                  </div>
                                )}
                              </td>
                              <td className="whitespace-nowrap py-3 pr-4">
                                <span className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-[var(--muted-foreground)]">
                                  {e.category}
                                </span>
                              </td>
                              <td className="whitespace-nowrap py-3 pr-4 capitalize text-[var(--muted-foreground)]">
                                {e.type}
                              </td>
                              <td
                                className="whitespace-nowrap py-3 pr-4 text-right font-semibold tabular"
                                style={{ color }}
                              >
                                {prefix}
                                {formatINR(e.amount)}
                              </td>
                              <td className="py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(e.id)}
                                  aria-label={`Delete ${e.subcategory}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--error)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards */}
                  <div className="divide-y divide-[var(--border)] sm:hidden">
                    {filteredEntries.map((e) => {
                      const color =
                        e.type === "income"
                          ? "var(--success)"
                          : e.type === "investment"
                            ? "var(--chart-2)"
                            : "var(--foreground)";
                      const prefix =
                        e.type === "income"
                          ? "+"
                          : e.type === "expense"
                            ? "−"
                            : "";
                      return (
                        <div
                          key={e.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">
                              {e.subcategory}
                            </div>
                            <div className="truncate text-xs text-[var(--muted-foreground)]">
                              {e.category} · {formatShortDate(e.date)}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className="text-xs font-semibold tabular"
                              style={{ color }}
                            >
                              {prefix}
                              {formatINR(e.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(e.id)}
                              aria-label={`Delete ${e.subcategory}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--error)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}

          {/* TAB 4: INSIGHTS (ALL MONTHS AGGREGATED) */}
          {tab === "insights" &&
            (() => {
              const avgSpend = allTime.expense / allTime.monthCount;
              const avgInvest = allTime.investment / allTime.monthCount;
              const investRate =
                allTime.income > 0
                  ? Math.round((allTime.investment / allTime.income) * 100)
                  : 0;

              const catRank = Object.keys(CATEGORY_SCHEMA.expense)
                .map((cat, idx) => {
                  const total = allTime.byCategory[cat] ?? 0;
                  const avg = total / allTime.monthCount;
                  const share =
                    allTime.expense > 0
                      ? Math.round((total / allTime.expense) * 100)
                      : 0;
                  const vsBudget =
                    (targets.expense[cat] ?? 0) > 0
                      ? avg - targets.expense[cat]
                      : 0;
                  return {
                    cat,
                    total,
                    avg,
                    share,
                    vsBudget,
                    color: CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length],
                  };
                })
                .sort((a, b) => b.total - a.total);

              const maxCat = Math.max(1, ...catRank.map((c) => c.total));
              const topCat = catRank[0];
              const pressureCat = [...catRank].sort(
                (a, b) => b.vsBudget - a.vsBudget
              )[0];

              const invRank = Object.keys(CATEGORY_SCHEMA.investment)
                .map((cat, idx) => {
                  const total = allTime.byInvestment[cat] ?? 0;
                  const share =
                    allTime.investment > 0
                      ? Math.round((total / allTime.investment) * 100)
                      : 0;
                  return {
                    cat,
                    total,
                    avg: total / allTime.monthCount,
                    share,
                    color:
                      CHART_SERIES_COLORS[(idx + 1) % CHART_SERIES_COLORS.length],
                  };
                })
                .sort((a, b) => b.total - a.total);

              return (
                <>
                  <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
                    <div className="surface-card rounded-2xl p-4 space-y-1.5">
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Total income
                      </div>
                      <div className="text-xl font-semibold tracking-tight tabular sm:text-2xl">
                        {formatINR(allTime.income)}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)]">
                        {allTime.monthCount} logged months
                      </div>
                    </div>
                    <div className="surface-card rounded-2xl p-4 space-y-1.5">
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Total spent
                      </div>
                      <div className="text-xl font-semibold tracking-tight tabular sm:text-2xl">
                        {formatINR(allTime.expense)}
                      </div>
                      <div className="text-xs tabular text-[var(--muted-foreground)]">
                        {formatINR(avgSpend)} avg / month
                      </div>
                    </div>
                    <div className="surface-card rounded-2xl p-4 space-y-1.5">
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Total invested
                      </div>
                      <div
                        className="text-xl font-semibold tracking-tight tabular sm:text-2xl"
                        style={{ color: "var(--chart-2)" }}
                      >
                        {formatINR(allTime.investment)}
                      </div>
                      <div className="text-xs tabular text-[var(--muted-foreground)]">
                        {investRate}% rate · {formatINR(avgInvest)}/mo
                      </div>
                    </div>
                    <div className="surface-card rounded-2xl p-4 space-y-1.5">
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Net unallocated
                      </div>
                      <div
                        className="text-xl font-semibold tracking-tight tabular sm:text-2xl"
                        style={{ color: "var(--success)" }}
                      >
                        {formatINR(allTime.remaining)}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Cash cushion built
                      </div>
                    </div>
                  </div>

                  {topCat && pressureCat && (
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                      <div className="surface-card flex items-center justify-between gap-3 rounded-2xl p-4">
                        <div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            Largest spend category overall
                          </div>
                          <div className="mt-0.5 text-sm font-semibold">
                            {topCat.cat}
                          </div>
                        </div>
                        <div className="text-right tabular">
                          <div className="text-sm font-semibold">
                            {formatINR(topCat.total)}
                          </div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            {topCat.share}% of spend
                          </div>
                        </div>
                      </div>
                      <div className="surface-card flex items-center justify-between gap-3 rounded-2xl p-4">
                        <div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            {pressureCat.vsBudget > 0
                              ? "Biggest budget pressure"
                              : "Strongest budget discipline"}
                          </div>
                          <div className="mt-0.5 text-sm font-semibold">
                            {pressureCat.cat}
                          </div>
                        </div>
                        <div className="text-right tabular">
                          <div
                            className="text-sm font-semibold"
                            style={{
                              color:
                                pressureCat.vsBudget > 0
                                  ? "var(--error)"
                                  : "var(--success)",
                            }}
                          >
                            {pressureCat.vsBudget > 0 ? "+" : "−"}
                            {formatINR(Math.abs(pressureCat.vsBudget))}/mo
                          </div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            vs monthly target
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold">All-months trend</h2>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          Income, spent, and invested across every month
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" />
                          Income
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-4)]" />
                          Spent
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-2)]" />
                          Invested
                        </span>
                      </div>
                    </div>
                    <div className="w-full overflow-x-auto">
                      <MonthlyBarChart data={monthlySeries} />
                    </div>
                  </section>

                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                    <section className="surface-card rounded-2xl p-4 sm:p-5 xl:col-span-2 space-y-1">
                      <div className="flex items-center justify-between pb-2">
                        <h2 className="text-sm font-semibold">
                          Cumulative spend by category
                        </h2>
                        <span className="text-xs tabular text-[var(--muted-foreground)]">
                          {formatINR(allTime.expense)}
                        </span>
                      </div>
                      {catRank.map((c) => (
                        <div
                          key={c.cat}
                          className="space-y-2 border-b border-[var(--border)] py-3 last:border-b-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ background: c.color }}
                              />
                              <span className="truncate font-semibold">{c.cat}</span>
                              <span className="shrink-0 tabular text-[var(--muted-foreground)]">
                                {c.share}%
                              </span>
                            </div>
                            <div className="shrink-0 text-right tabular">
                              <span className="font-semibold">
                                {formatINR(c.total)}
                              </span>
                              <span className="ml-1.5 text-[var(--muted-foreground)]">
                                ({formatINR(c.avg)}/mo)
                              </span>
                            </div>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--background)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(c.total / maxCat) * 100}%`,
                                background: c.color,
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-xs text-[var(--muted-foreground)]">
                            <span>Across {allTime.monthCount} active months</span>
                            <span
                              className="font-medium"
                              style={{
                                color:
                                  c.vsBudget > 0
                                    ? "var(--error)"
                                    : "var(--success)",
                              }}
                            >
                              {c.vsBudget > 0
                                ? `Avg over by ${formatINR(c.vsBudget)}`
                                : `Avg under by ${formatINR(Math.abs(c.vsBudget))}`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </section>

                    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-1">
                      <div className="flex items-center justify-between pb-2">
                        <h2 className="text-sm font-semibold">
                          Cumulative investments
                        </h2>
                        <span
                          className="text-xs font-semibold tabular"
                          style={{ color: "var(--chart-2)" }}
                        >
                          {formatINR(allTime.investment)}
                        </span>
                      </div>
                      {invRank.map((item) => (
                        <div
                          key={item.cat}
                          className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-3 text-xs last:border-b-0"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm"
                              style={{ background: item.color }}
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold">
                                {item.cat}
                              </div>
                              <div className="tabular text-[var(--muted-foreground)]">
                                {formatINR(item.avg)} avg / month
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular">
                            <div className="font-semibold">
                              {formatINR(item.total)}
                            </div>
                            <div className="text-[var(--muted-foreground)]">
                              {item.share}% share
                            </div>
                          </div>
                        </div>
                      ))}
                    </section>
                  </div>
                </>
              );
            })()}
        </main>
      </div>

      {/* Mobile Fixed Bottom Nav with iPhone safe-area inset */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--card)]/95 px-2 pt-1.5 backdrop-blur md:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "flex h-12 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors",
                active
                  ? "bg-[var(--background)] text-[var(--foreground)]"
                  : "text-[var(--muted-foreground)]"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <AddEntryModal
        key={`add-${monthKey}-${addOpen}`}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        monthKey={monthKey}
        onSubmit={handleAddEntry}
      />
      <SetIncomeModal
        key={`inc-${monthKey}-${incomeOpen}`}
        open={incomeOpen}
        onClose={() => setIncomeOpen(false)}
        monthKey={monthKey}
        initialSalary={currentIncomeSplit.salary}
        initialOther={currentIncomeSplit.other}
        prevMonthLabel={formatMonthLabel(prevMonthKey, "short")}
        onCopyPrevious={() => getMonthIncomeSplit(prevMonthKey)}
        onSubmit={handleSaveIncome}
      />

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="surface-card fixed bottom-20 right-4 z-50 rounded-xl px-3.5 py-2.5 text-xs font-medium md:bottom-5 md:right-5"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

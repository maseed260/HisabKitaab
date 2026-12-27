import {
  DEFAULT_TARGETS,
  SEED_TRANSACTIONS,
  type TargetsConfig,
  type Transaction,
} from "@/lib/schema";

/**
 * Lightweight in-memory server store for local API testing before Supabase is wired.
 * Client UI persists changes in localStorage so data survives reloads in demo mode.
 */
let entriesStore: Transaction[] = SEED_TRANSACTIONS.map((e) => ({ ...e }));
let targetsStore: TargetsConfig = {
  expense: { ...DEFAULT_TARGETS.expense },
  investment: { ...DEFAULT_TARGETS.investment },
};

export function listEntries(filters?: {
  month?: string | null;
  type?: string | null;
  category?: string | null;
  q?: string | null;
}): Transaction[] {
  const q = filters?.q?.trim().toLowerCase() ?? "";
  return entriesStore
    .filter((e) => !filters?.month || e.month === filters.month)
    .filter((e) => !filters?.type || filters.type === "all" || e.type === filters.type)
    .filter(
      (e) =>
        !filters?.category ||
        filters.category === "all" ||
        e.category === filters.category
    )
    .filter(
      (e) =>
        !q ||
        e.subcategory.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.note ?? "").toLowerCase().includes(q)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export function addEntry(entry: Omit<Transaction, "id" | "month">): Transaction {
  const created: Transaction = {
    ...entry,
    id: crypto.randomUUID(),
    month: entry.date.slice(0, 7),
  };
  entriesStore = [created, ...entriesStore];
  return created;
}

export function deleteEntry(id: string): boolean {
  const before = entriesStore.length;
  entriesStore = entriesStore.filter((e) => e.id !== id);
  return entriesStore.length < before;
}

export function setMonthIncome(month: string, salary: number, other: number): Transaction[] {
  entriesStore = entriesStore.filter(
    (e) => !(e.month === month && e.type === "income")
  );
  const inserted: Transaction[] = [];
  if (salary > 0) {
    const tx: Transaction = {
      id: crypto.randomUUID(),
      month,
      type: "income",
      category: "Salary",
      subcategory: "Monthly salary",
      amount: salary,
      date: `${month}-01`,
      note: `${month} salary`,
    };
    entriesStore.unshift(tx);
    inserted.push(tx);
  }
  if (other > 0) {
    const tx: Transaction = {
      id: crypto.randomUUID(),
      month,
      type: "income",
      category: "Other income",
      subcategory: "Freelance",
      amount: other,
      date: `${month}-01`,
      note: `${month} extra income`,
    };
    entriesStore.unshift(tx);
    inserted.push(tx);
  }
  return inserted;
}

export function getTargets(): TargetsConfig {
  return targetsStore;
}

export function setTarget(
  kind: "expense" | "investment",
  category: string,
  amount: number
): TargetsConfig {
  targetsStore = {
    ...targetsStore,
    [kind]: {
      ...targetsStore[kind],
      [category]: amount,
    },
  };
  return targetsStore;
}

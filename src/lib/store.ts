import {
  DEFAULT_TARGETS,
  SEED_TRANSACTIONS,
  type TargetsConfig,
  type Transaction,
} from "@/lib/schema";

const ENTRIES_KEY = "hisabkitaab.entries.v1";
const TARGETS_KEY = "hisabkitaab.targets.v1";

export function loadLocalEntries(): Transaction[] {
  if (typeof window === "undefined") return SEED_TRANSACTIONS;
  try {
    const raw = window.localStorage.getItem(ENTRIES_KEY);
    if (!raw) return SEED_TRANSACTIONS;
    const parsed = JSON.parse(raw) as Transaction[];
    return Array.isArray(parsed) ? parsed : SEED_TRANSACTIONS;
  } catch {
    return SEED_TRANSACTIONS;
  }
}

export function saveLocalEntries(entries: Transaction[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function loadLocalTargets(): TargetsConfig {
  if (typeof window === "undefined") return DEFAULT_TARGETS;
  try {
    const raw = window.localStorage.getItem(TARGETS_KEY);
    if (!raw) return DEFAULT_TARGETS;
    const parsed = JSON.parse(raw) as TargetsConfig;
    return {
      expense: { ...DEFAULT_TARGETS.expense, ...(parsed?.expense ?? {}) },
      investment: { ...DEFAULT_TARGETS.investment, ...(parsed?.investment ?? {}) },
    };
  } catch {
    return DEFAULT_TARGETS;
  }
}

export function saveLocalTargets(targets: TargetsConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TARGETS_KEY, JSON.stringify(targets));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetLocalData(): { entries: Transaction[]; targets: TargetsConfig } {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ENTRIES_KEY);
    window.localStorage.removeItem(TARGETS_KEY);
  }
  return {
    entries: SEED_TRANSACTIONS.map((e) => ({ ...e })),
    targets: {
      expense: { ...DEFAULT_TARGETS.expense },
      investment: { ...DEFAULT_TARGETS.investment },
    },
  };
}

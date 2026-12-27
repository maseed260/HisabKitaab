import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_TARGETS,
  type EntryType,
  type TargetsConfig,
  type Transaction,
} from "@/lib/schema";

interface DbTransactionRow {
  id: string;
  type: EntryType;
  category: string;
  subcategory: string;
  amount: number | string;
  date: string;
  month_key: string;
  note: string | null;
}

interface DbTargetRow {
  kind: "expense" | "investment";
  category: string;
  target_amount: number | string;
}

export async function fetchUserData(supabase: SupabaseClient): Promise<{
  entries: Transaction[];
  targets: TargetsConfig;
}> {
  const [txRes, targetRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, type, category, subcategory, amount, date, month_key, note")
      .order("date", { ascending: false }),
    supabase
      .from("monthly_targets")
      .select("kind, category, target_amount"),
  ]);

  if (txRes.error) throw txRes.error;
  if (targetRes.error) throw targetRes.error;

  const entries: Transaction[] = ((txRes.data ?? []) as DbTransactionRow[]).map(
    (row) => ({
      id: row.id,
      month: row.month_key || row.date.slice(0, 7),
      type: row.type,
      category: row.category,
      subcategory: row.subcategory,
      amount: Number(row.amount),
      date: row.date,
      note: row.note ?? undefined,
    })
  );

  const targets: TargetsConfig = {
    expense: { ...DEFAULT_TARGETS.expense },
    investment: { ...DEFAULT_TARGETS.investment },
  };

  for (const row of (targetRes.data ?? []) as DbTargetRow[]) {
    if (row.kind === "expense" || row.kind === "investment") {
      targets[row.kind][row.category] = Number(row.target_amount);
    }
  }

  return { entries, targets };
}

export async function insertTransaction(
  supabase: SupabaseClient,
  userId: string,
  payload: Omit<Transaction, "id" | "month">
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: userId,
      type: payload.type,
      category: payload.category,
      subcategory: payload.subcategory,
      amount: payload.amount,
      date: payload.date,
      note: payload.note ?? null,
    })
    .select("id, type, category, subcategory, amount, date, month_key, note")
    .single();

  if (error) throw error;
  const row = data as DbTransactionRow;
  return {
    id: row.id,
    month: row.month_key || row.date.slice(0, 7),
    type: row.type,
    category: row.category,
    subcategory: row.subcategory,
    amount: Number(row.amount),
    date: row.date,
    note: row.note ?? undefined,
  };
}

export async function deleteTransaction(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}

export async function replaceMonthlyIncome(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string,
  salary: number,
  other: number
): Promise<Transaction[]> {
  const { error: delError } = await supabase
    .from("transactions")
    .delete()
    .eq("month_key", monthKey)
    .eq("type", "income");
  if (delError) throw delError;

  const toInsert: {
    user_id: string;
    type: EntryType;
    category: string;
    subcategory: string;
    amount: number;
    date: string;
    note: string;
  }[] = [];

  if (salary > 0) {
    toInsert.push({
      user_id: userId,
      type: "income",
      category: "Salary",
      subcategory: "Monthly salary",
      amount: salary,
      date: `${monthKey}-01`,
      note: `${monthKey} salary`,
    });
  }
  if (other > 0) {
    toInsert.push({
      user_id: userId,
      type: "income",
      category: "Other income",
      subcategory: "Freelance",
      amount: other,
      date: `${monthKey}-01`,
      note: `${monthKey} extra income`,
    });
  }

  if (toInsert.length === 0) return [];

  const { data, error } = await supabase
    .from("transactions")
    .insert(toInsert)
    .select("id, type, category, subcategory, amount, date, month_key, note");
  if (error) throw error;

  return ((data ?? []) as DbTransactionRow[]).map((row) => ({
    id: row.id,
    month: row.month_key || row.date.slice(0, 7),
    type: row.type,
    category: row.category,
    subcategory: row.subcategory,
    amount: Number(row.amount),
    date: row.date,
    note: row.note ?? undefined,
  }));
}

export async function upsertTarget(
  supabase: SupabaseClient,
  userId: string,
  kind: "expense" | "investment",
  category: string,
  amount: number
): Promise<void> {
  const { error } = await supabase.from("monthly_targets").upsert(
    {
      user_id: userId,
      kind,
      category,
      target_amount: amount,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,kind,category" }
  );
  if (error) throw error;
}

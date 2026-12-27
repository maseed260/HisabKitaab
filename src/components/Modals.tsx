"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { CATEGORY_SCHEMA, type EntryType } from "@/lib/schema";
import { formatINR, formatMonthLabel } from "@/lib/utils";

export function AddEntryModal({
  open,
  onClose,
  monthKey,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  monthKey: string;
  onSubmit: (payload: {
    type: EntryType;
    category: string;
    subcategory: string;
    amount: number;
    date: string;
    note?: string;
  }) => void;
}) {
  const [type, setType] = useState<EntryType>("expense");
  const categories = Object.keys(CATEGORY_SCHEMA[type]);
  const [category, setCategory] = useState<string>(categories[0]);
  const subcategories = CATEGORY_SCHEMA[type][category] ?? [];
  const [subcategory, setSubcategory] = useState<string>(subcategories[0] ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(`${monthKey}-15`);
  const [note, setNote] = useState("");

  if (!open) return null;

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    const nextCat = Object.keys(CATEGORY_SCHEMA[nextType])[0];
    setCategory(nextCat);
    setSubcategory(CATEGORY_SCHEMA[nextType][nextCat][0]);
  };

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    setSubcategory(CATEGORY_SCHEMA[type][nextCat]?.[0] ?? "");
  };

  const presets =
    type === "income"
      ? [10000, 25000, 50000, 145000]
      : type === "investment"
        ? [2000, 5000, 10000, 25000]
        : [250, 500, 1200, 3000];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    onSubmit({
      type,
      category,
      subcategory,
      amount: numeric,
      date,
      note: note.trim() || undefined,
    });
    setAmount("");
    setNote("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-entry-title"
    >
      <form
        onSubmit={handleSave}
        className="surface-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-entry-title" className="text-base font-semibold">
              Add entry
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Log an entry for {formatMonthLabel(monthKey, "long")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Type */}
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--background)] p-1">
          {(["expense", "investment", "income"] as EntryType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleTypeChange(t)}
              className={`h-8 rounded-md text-xs font-medium capitalize transition-colors ${
                type === t
                  ? "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "border border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <label
            htmlFor="entry-amount"
            className="block text-xs font-medium text-[var(--muted-foreground)]"
          >
            Amount (INR)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--muted-foreground)]">
              ₹
            </span>
            <input
              id="entry-amount"
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-lg font-semibold tabular focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(String(p))}
                className="h-6 rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs tabular text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {formatINR(p)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="entry-category"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Category
            </label>
            <select
              id="entry-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs focus:border-[var(--primary)] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="entry-sub"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Item
            </label>
            <select
              id="entry-sub"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs focus:border-[var(--primary)] focus:outline-none"
            >
              {subcategories.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="entry-date"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs tabular focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="entry-note"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Note
            </label>
            <input
              id="entry-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional context"
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-9 rounded-lg bg-[var(--primary)] px-4 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
          >
            Save {type}
          </button>
        </div>
      </form>
    </div>
  );
}

export function SetIncomeModal({
  open,
  onClose,
  monthKey,
  initialSalary,
  initialOther,
  prevMonthLabel,
  onCopyPrevious,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  monthKey: string;
  initialSalary: number;
  initialOther: number;
  prevMonthLabel: string;
  onCopyPrevious: () => { salary: number; other: number };
  onSubmit: (salary: number, other: number) => void;
}) {
  const [salary, setSalary] = useState(initialSalary > 0 ? String(initialSalary) : "");
  const [other, setOther] = useState(initialOther > 0 ? String(initialOther) : "");

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(Number(salary) || 0, Number(other) || 0);
    onClose();
  };

  const handleCopy = () => {
    const prev = onCopyPrevious();
    setSalary(prev.salary > 0 ? String(prev.salary) : "");
    setOther(prev.other > 0 ? String(prev.other) : "");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-income-title"
    >
      <form
        onSubmit={handleSave}
        className="surface-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="set-income-title" className="text-base font-semibold">
              Set monthly income
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Update salary and extra income for {formatMonthLabel(monthKey, "long")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="income-salary"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Monthly salary (₹)
            </label>
            <input
              id="income-salary"
              type="number"
              min="0"
              step="500"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="e.g. 145000"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-medium tabular focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="income-other"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Freelance / bonus / other (₹)
            </label>
            <input
              id="income-other"
              type="number"
              min="0"
              step="500"
              value={other}
              onChange={(e) => setOther(e.target.value)}
              placeholder="0"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-medium tabular focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={handleCopy}
            className="text-xs font-medium text-[var(--link)] hover:underline"
          >
            Copy from {prevMonthLabel}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[var(--primary)] px-4 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
            >
              Save income
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

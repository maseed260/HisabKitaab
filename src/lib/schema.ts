import { z } from "zod";

export type EntryType = "income" | "expense" | "investment";

export const CATEGORY_SCHEMA: Record<EntryType, Record<string, string[]>> = {
  income: {
    Salary: ["Monthly salary", "Bonus"],
    "Other income": ["Freelance", "Dividends & interest", "Refund or cashback"],
  },
  expense: {
    "Household & utilities": [
      "Rent",
      "Groceries",
      "Electricity bill",
      "Wi-Fi bill",
      "Water, gas & maintenance",
    ],
    "Quick commerce": [
      "Blinkit",
      "Swiggy Instamart",
      "Zepto",
      "Other instant delivery",
    ],
    "Eating out": ["Restaurants", "Cafes & coffee", "Food delivery"],
    Shopping: [
      "Clothes & accessories",
      "Electronics",
      "Home & lifestyle",
      "Online shopping",
    ],
    Miscellaneous: [
      "Travel & commute",
      "Health & pharmacy",
      "Subscriptions",
      "Other",
    ],
  },
  investment: {
    "Mutual funds": [
      "Index fund SIP",
      "Flexi cap / equity",
      "Debt / liquid fund",
    ],
    "Gold & silver / ETFs": [
      "Gold ETF / SGB",
      "Silver ETF",
      "Nifty / sector ETF",
    ],
    "US stocks": ["US ETFs", "Individual stocks"],
  },
};

export interface Transaction {
  id: string;
  month: string; // YYYY-MM
  type: EntryType;
  category: string;
  subcategory: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface TargetsConfig {
  expense: Record<string, number>;
  investment: Record<string, number>;
}

export const DEFAULT_EXPENSE_BUDGETS: Record<string, number> = {
  "Household & utilities": 45000,
  "Quick commerce": 6000,
  "Eating out": 8000,
  Shopping: 10000,
  Miscellaneous: 5000,
};

export const DEFAULT_INVESTMENT_TARGETS: Record<string, number> = {
  "Mutual funds": 25000,
  "Gold & silver / ETFs": 10000,
  "US stocks": 15000,
};

export const DEFAULT_TARGETS: TargetsConfig = {
  expense: DEFAULT_EXPENSE_BUDGETS,
  investment: DEFAULT_INVESTMENT_TARGETS,
};

export const createEntrySchema = z.object({
  type: z.enum(["income", "expense", "investment"]),
  category: z.string().min(1).max(80),
  subcategory: z.string().min(1).max(80),
  amount: z.number().finite().positive().max(1_000_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  note: z.string().max(240).optional(),
});

export const setMonthlyIncomeSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
  salary: z.number().finite().min(0).max(1_000_000_000),
  other: z.number().finite().min(0).max(1_000_000_000),
});

export const updateTargetsSchema = z.object({
  kind: z.enum(["expense", "investment"]),
  category: z.string().min(1).max(80),
  amount: z.number().finite().min(0).max(1_000_000_000),
});

export const CHART_SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export const SEED_MONTHS = ["2026-10", "2026-11", "2026-12", "2027-01"];

export const SEED_TRANSACTIONS: Transaction[] = [
  // October 2026
  { id: "seed-201", month: "2026-10", type: "income", category: "Salary", subcategory: "Monthly salary", amount: 145000, date: "2026-10-01", note: "October payroll" },
  { id: "seed-202", month: "2026-10", type: "expense", category: "Household & utilities", subcategory: "Rent", amount: 28000, date: "2026-10-02", note: "Apartment rent" },
  { id: "seed-203", month: "2026-10", type: "expense", category: "Household & utilities", subcategory: "Groceries", amount: 8800, date: "2026-10-05", note: "Monthly staples" },
  { id: "seed-204", month: "2026-10", type: "expense", category: "Household & utilities", subcategory: "Electricity bill", amount: 4650, date: "2026-10-06", note: "AC usage" },
  { id: "seed-205", month: "2026-10", type: "expense", category: "Household & utilities", subcategory: "Wi-Fi bill", amount: 1179, date: "2026-10-06", note: "Broadband" },
  { id: "seed-206", month: "2026-10", type: "expense", category: "Quick commerce", subcategory: "Blinkit", amount: 3100, date: "2026-10-12", note: "Quick essentials" },
  { id: "seed-207", month: "2026-10", type: "expense", category: "Quick commerce", subcategory: "Swiggy Instamart", amount: 2950, date: "2026-10-19", note: "Groceries top-up" },
  { id: "seed-208", month: "2026-10", type: "expense", category: "Eating out", subcategory: "Restaurants", amount: 6400, date: "2026-10-14", note: "Festive dinners" },
  { id: "seed-209", month: "2026-10", type: "expense", category: "Shopping", subcategory: "Clothes & accessories", amount: 11800, date: "2026-10-20", note: "Festive shopping" },
  { id: "seed-210", month: "2026-10", type: "expense", category: "Miscellaneous", subcategory: "Travel & commute", amount: 4200, date: "2026-10-24", note: "Cabs & fuel" },
  { id: "seed-211", month: "2026-10", type: "investment", category: "Mutual funds", subcategory: "Index fund SIP", amount: 25000, date: "2026-10-03", note: "Monthly SIP" },
  { id: "seed-212", month: "2026-10", type: "investment", category: "Gold & silver / ETFs", subcategory: "Gold ETF / SGB", amount: 10000, date: "2026-10-08", note: "Gold ETF" },
  { id: "seed-213", month: "2026-10", type: "investment", category: "US stocks", subcategory: "US ETFs", amount: 10000, date: "2026-10-15", note: "VOO allocation" },

  // November 2026
  { id: "seed-101", month: "2026-11", type: "income", category: "Salary", subcategory: "Monthly salary", amount: 145000, date: "2026-11-01", note: "November payroll" },
  { id: "seed-102", month: "2026-11", type: "expense", category: "Household & utilities", subcategory: "Rent", amount: 28000, date: "2026-11-02", note: "Apartment rent" },
  { id: "seed-103", month: "2026-11", type: "expense", category: "Household & utilities", subcategory: "Groceries", amount: 9100, date: "2026-11-05", note: "Monthly staples" },
  { id: "seed-104", month: "2026-11", type: "expense", category: "Household & utilities", subcategory: "Electricity bill", amount: 4200, date: "2026-11-06", note: "Power bill" },
  { id: "seed-105", month: "2026-11", type: "expense", category: "Household & utilities", subcategory: "Wi-Fi bill", amount: 1179, date: "2026-11-06", note: "Broadband" },
  { id: "seed-106", month: "2026-11", type: "expense", category: "Quick commerce", subcategory: "Blinkit", amount: 3400, date: "2026-11-11", note: "Top-ups" },
  { id: "seed-107", month: "2026-11", type: "expense", category: "Quick commerce", subcategory: "Zepto", amount: 1850, date: "2026-11-16", note: "Snacks" },
  { id: "seed-108", month: "2026-11", type: "expense", category: "Eating out", subcategory: "Restaurants", amount: 5200, date: "2026-11-18", note: "Family dinner" },
  { id: "seed-109", month: "2026-11", type: "expense", category: "Shopping", subcategory: "Online shopping", amount: 8600, date: "2026-11-20", note: "Home items" },
  { id: "seed-110", month: "2026-11", type: "expense", category: "Miscellaneous", subcategory: "Travel & commute", amount: 3800, date: "2026-11-24", note: "Cabs & fuel" },
  { id: "seed-111", month: "2026-11", type: "investment", category: "Mutual funds", subcategory: "Index fund SIP", amount: 25000, date: "2026-11-03", note: "Monthly SIP" },
  { id: "seed-112", month: "2026-11", type: "investment", category: "Gold & silver / ETFs", subcategory: "Gold ETF / SGB", amount: 10000, date: "2026-11-07", note: "Gold ETF" },
  { id: "seed-113", month: "2026-11", type: "investment", category: "US stocks", subcategory: "US ETFs", amount: 12000, date: "2026-11-14", note: "VOO allocation" },

  // December 2026
  { id: "seed-001", month: "2026-12", type: "income", category: "Salary", subcategory: "Monthly salary", amount: 145000, date: "2026-12-01", note: "December payroll" },
  { id: "seed-002", month: "2026-12", type: "expense", category: "Household & utilities", subcategory: "Rent", amount: 28000, date: "2026-12-02", note: "Apartment rent" },
  { id: "seed-003", month: "2026-12", type: "investment", category: "Mutual funds", subcategory: "Index fund SIP", amount: 25000, date: "2026-12-03", note: "Nifty 50 & Midcap SIP" },
  { id: "seed-004", month: "2026-12", type: "expense", category: "Household & utilities", subcategory: "Electricity bill", amount: 3450, date: "2026-12-05", note: "Monthly power bill" },
  { id: "seed-005", month: "2026-12", type: "expense", category: "Household & utilities", subcategory: "Wi-Fi bill", amount: 1179, date: "2026-12-05", note: "Fiber broadband" },
  { id: "seed-006", month: "2026-12", type: "investment", category: "Gold & silver / ETFs", subcategory: "Gold ETF / SGB", amount: 8000, date: "2026-12-06", note: "Gold ETF" },
  { id: "seed-007", month: "2026-12", type: "expense", category: "Household & utilities", subcategory: "Groceries", amount: 8200, date: "2026-12-08", note: "Staples & produce" },
  { id: "seed-008", month: "2026-12", type: "expense", category: "Quick commerce", subcategory: "Blinkit", amount: 2150, date: "2026-12-10", note: "Dairy & fruit" },
  { id: "seed-009", month: "2026-12", type: "expense", category: "Eating out", subcategory: "Restaurants", amount: 3800, date: "2026-12-12", note: "Dinner with friends" },
  { id: "seed-010", month: "2026-12", type: "investment", category: "US stocks", subcategory: "US ETFs", amount: 15000, date: "2026-12-13", note: "VOO (INR eq.)" },
  { id: "seed-011", month: "2026-12", type: "expense", category: "Quick commerce", subcategory: "Swiggy Instamart", amount: 1940, date: "2026-12-14", note: "Essentials" },
  { id: "seed-012", month: "2026-12", type: "expense", category: "Shopping", subcategory: "Clothes & accessories", amount: 6499, date: "2026-12-16", note: "Winter jacket" },
  { id: "seed-013", month: "2026-12", type: "expense", category: "Quick commerce", subcategory: "Zepto", amount: 2680, date: "2026-12-18", note: "Snacks & coffee beans" },
  { id: "seed-014", month: "2026-12", type: "expense", category: "Eating out", subcategory: "Cafes & coffee", amount: 2450, date: "2026-12-19", note: "Cafe sessions" },
  { id: "seed-015", month: "2026-12", type: "expense", category: "Shopping", subcategory: "Electronics", amount: 4800, date: "2026-12-21", note: "Wireless earbuds" },
  { id: "seed-016", month: "2026-12", type: "expense", category: "Miscellaneous", subcategory: "Subscriptions", amount: 1299, date: "2026-12-22", note: "Streaming & cloud" },
  { id: "seed-017", month: "2026-12", type: "expense", category: "Eating out", subcategory: "Food delivery", amount: 2650, date: "2026-12-24", note: "Late-night delivery" },
  { id: "seed-018", month: "2026-12", type: "expense", category: "Miscellaneous", subcategory: "Travel & commute", amount: 2100, date: "2026-12-26", note: "Cabs & fuel" },
  { id: "seed-019", month: "2026-12", type: "investment", category: "Gold & silver / ETFs", subcategory: "Silver ETF", amount: 4000, date: "2026-12-26", note: "Silver ETF buy" },
  // January 2027 starts intentionally empty so users can try Set monthly income / Copy from previous month.
];

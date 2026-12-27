# HisabKitaab

Personal income, spending, and investment tracker built for both **desktop** and **iPhone** (PWA-ready).

Track where every rupee goes—rent, groceries, bills, Blinkit/Instamart/Zepto, eating out, shopping, and miscellaneous—alongside your investments in mutual funds, gold/silver ETFs, and US stocks.

## Views

- **Overview:** Monthly KPIs (`Income`, `Spent`, `Invested`, `Leftover cash`) with month-over-month deltas, grouped comparison bar chart, investment goal progress, and spending vs. budget breakdown.
- **Budgets & breakdown:** Monthly plan strip, interactive donut chart (`Expenses` / `Investments` toggle), and editable **expense budgets** + **investment targets**.
- **Entries:** Searchable, filterable ledger (responsive table on desktop, stacked cards on iPhone) with a modal **Add entry** flow and reconciled totals.
- **Insights:** All-time aggregated view across every logged month—lifetime totals, biggest spend category, budget pressure highlight, all-months comparison chart, cumulative category spend vs. monthly target, and cumulative investments split.

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **API:** Next.js Route Handlers (`src/app/api/**`)
- **Validation:** Zod (`src/lib/schema.ts`)
- **Database (ready to connect):** Supabase (PostgreSQL) with Row Level Security (`supabase/schema.sql`)
- **Local fallback:** Works immediately out of the box using browser `localStorage` so you can test before setting up Supabase.

## Getting Started (Local)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To switch between months, use the `< Dec 2026 >` switcher in the top bar. **January 2027** starts empty so you can try **Set income** or **Copy from Dec 2026**.

## Connecting Supabase (Cloud Sync for iPhone + PC)

1. Create a free project at [supabase.com](https://supabase.com).
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
3. Copy `.env.example` to `.env.local` and fill in your project URL and anon key:
   ```bash
   cp .env.example .env.local
   ```
   *(Never commit `.env.local` or any real credentials—it is ignored by `.gitignore`.)*

## API Endpoints

- `GET / POST /api/entries` — list filtered entries (`month`, `type`, `category`, `q`) or create a new entry
- `DELETE /api/entries/[id]` — delete an entry by ID
- `PUT /api/income` — set or replace monthly salary and extra income
- `GET / PUT /api/budgets` — fetch or update monthly expense budgets and investment targets
- `GET /api/insights` — aggregated all-time totals and category breakdowns

## Install on iPhone (PWA)

1. Deploy to Vercel (HTTPS is required for iOS PWA install).
2. Open the deployed URL in **Safari** on your iPhone.
3. Tap **Share → Add to Home Screen**.

## Project Structure

```text
src/
  app/
    api/          # Validated Next.js route handlers
    globals.css   # Theme tokens (light & dark)
    layout.tsx    # PWA metadata, viewport safe-area, fonts
    page.tsx      # Entry point
  components/
    HisabKitaabApp.tsx  # Main shell & all 4 views
    Charts.tsx          # Recharts bar & donut charts
    Modals.tsx          # Add Entry & Set Monthly Income modals
  lib/
    schema.ts     # Categories, Zod schemas, types & seed data
    store.ts      # localStorage persistence layer
    server-db.ts  # In-memory API dev fallback
    utils.ts      # INR formatting & month helpers
supabase/
  schema.sql      # Postgres tables & RLS policies
```

## Scripts

```bash
npm run dev    # Start dev server
npm run build  # Production build
npm run start  # Start production server
npm run lint   # Run ESLint
```

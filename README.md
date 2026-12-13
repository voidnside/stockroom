# Stockroom

Inventory management for small businesses — track products, suppliers, and every stock change in one place, with low-stock alerts and a live dashboard.

Built as a portfolio project to demonstrate **relational data modeling, role-based access, transactional stock updates, and useful reporting**.

## Status

Complete and tested locally, **not deployed** — there is no hosted demo.
Everything runs on your own machine (or your own database); the optional
Vercel wiring at the bottom of this README is provided but unused. The
demo accounts and rows created by the seed are **development-only sample
data** for exploring the role matrix and dashboards — never production
content.

## Screenshots

**Dashboard — active products, low stock and units on hand**

![Dashboard with stat cards: 13 active products, 7 low stock, 131 units on hand](docs/screenshots/01-dashboard.jpeg)

**Purchase order — draft until lines are received into stock**

![PO-0001 detail page with a Cordless Drill line item and estimated total](docs/screenshots/02-purchase-order.jpeg)

**CSV import — preview first, commit the whole file in one transaction**

![Import page listing required CSV columns and a template preview](docs/screenshots/03-import-csv.jpeg)

**Stock adjustment writes the append-only movement ledger**

![Product page showing a new balance of 22 above the movement history table](docs/screenshots/04-adjustment.jpeg)

## Features (v1)

- **Authentication** — email/password accounts (Auth.js), each signup gets its own workspace
- **Multi-workspace** — one account can belong to several businesses; switch anytime
- **Roles** — `OWNER` (full access, member management) vs `STAFF` (day-to-day inventory work)
- **Products** — searchable catalog with SKU (unique per workspace), unit of measure, supplier link, archive flag
- **Stock adjustments** — every change is recorded with a reason, note, and author
- **Append-only movement history** — corrections are new rows, never edits; the ledger always explains the current balance
- **Low-stock alerts** — per-product threshold, dashboard list, and a one-click filter
- **Dashboard** — active products, low stock, out of stock, units on hand, recent activity
- **Suppliers** — contact records linked to products
- **Purchase orders** — draft → ordered → receive; receiving writes one RESTOCK movement per line in the same transaction (and can never double-apply, even under concurrent requests)
- **CSV import** — two-phase upload: validate and preview first, then commit the whole file in one transaction
- **Tests** — 49 Vitest tests covering stock rules, purchase-order lifecycles, permissions, validation, and query scoping

### The interesting part: safe stock updates

Every adjustment runs in a single database transaction with a guarded SQL update:

```sql
UPDATE "Product"
SET "quantity" = "quantity" + $delta
WHERE "id" = $id
  AND "quantity" + $delta >= 0   -- ← negative stock is impossible
RETURNING "quantity"
```

- The row lock makes concurrent adjustments safe (no lost updates)
- The `>= 0` predicate makes negative stock impossible even if app checks are bypassed
- Database `CHECK` constraints back the same rules up as a second line of defense
- The matching ledger row (`StockMovement`) is written in the same transaction

## Tech stack

| Layer     | Choice |
|-----------|--------|
| Framework | Next.js 16 (App Router, Server Components, Route Handlers) |
| Language  | TypeScript (strict) |
| Database  | PostgreSQL 14+ (embedded locally, Neon optional) + Prisma 7 |
| Auth      | Auth.js v5 (credentials, JWT sessions) |
| Validation| Zod at every API boundary |
| Styling   | Tailwind CSS 4 |
| Caching   | Cache Components (`use cache: private` session reads, streaming via Suspense) |
| CSV       | PapaParse (preview-then-commit import) |
| Tests     | Vitest against a dedicated `stockroom_test` database |

## Getting started

```bash
# 1. Environment — copy the template (embedded-database defaults)
cp .env.example .env.local
#    Prefer your own server or Neon? Replace DATABASE_URL there instead,
#    and generate AUTH_SECRET with: openssl rand -base64 32

# 2. Install
npm install

# 3. Database — either the embedded server (no install, nothing to sign up
#    for) …
npm run db:dev            # keep it running in a second terminal

#    … then migrate + seed demo data
npx prisma migrate dev
npm run db:seed

# 4. Run
npm run dev

# 5. Tests (derives a separate stockroom_test database automatically)
npm test
```

### Demo accounts (after seeding — development-only)

These accounts exist only in your local database; the seed never runs
against production.

| Role  | Email                 | Password      |
|-------|-----------------------|---------------|
| Owner | `demo@stockroom.dev`  | `stockroom123`|
| Staff | `staff@stockroom.dev` | `stockroom123`|

Staff is a good way to see role restrictions (e.g. member management returns `403`).

## Project structure

```
prisma/
  schema.prisma           # User, Workspace, Membership, Product, Supplier, StockMovement
  migrations/             # incl. CHECK constraints for stock rules
  seed.ts                 # demo workspace with movement history
src/
  auth.ts                 # Auth.js config
  proxy.ts                # optimistic auth redirects
  app/
    (auth)/               # login, register
    (app)/                # dashboard, products, suppliers, workspaces
    api/                  # REST route handlers (products, adjustments, suppliers, …)
  lib/
    inventory/stock.ts    # ★ transactional adjustment service (the rules live here)
    queries/              # shared read layer used by pages and the API
    permissions.ts        # role → action matrix
    api.ts                # auth/workspace guard for route handlers
    validation/           # Zod schemas
  components/             # UI primitives + feature components
```

## API overview

```
GET    /api/products                      list + ?search= &lowStock=true
POST   /api/products                      create (opening qty → INITIAL movement)
PATCH  /api/products/:id                  update metadata / archive
POST   /api/products/import               CSV: mode=preview | mode=commit (multipart)
POST   /api/products/:id/adjustments      record stock change (RESTOCK, SALE, …)
GET    /api/products/:id/movements        append-only history
GET/POST /api/suppliers                   list / create
PATCH  /api/suppliers/:id                 update
GET/POST /api/purchase-orders             list (?status=) / create draft
GET    /api/purchase-orders/:id           detail with lines
POST   /api/purchase-orders/:id/transition  order | receive | cancel
GET    /api/dashboard/summary             counts + low-stock + recent activity
GET/POST /api/workspaces                  list mine / create
POST   /api/workspaces/active             switch active workspace
GET/POST /api/workspaces/:id/members      list / add members (OWNER only)
POST   /api/register                      create account + first workspace
```

All endpoints re-check the session and workspace membership server-side — the UI never decides permissions.

## Testing

```bash
npm test
```

Vitest runs against a dedicated `stockroom_test` database **on the same
server** as the configured `DATABASE_URL` (created and migrated
automatically by the global setup) — a hard
guard in `tests/helpers.ts` refuses to run if `DATABASE_URL` ever points
anywhere else. Files run sequentially because they share that database.

Covered: stock rules (negative/zero/foreign-workspace/concurrent adjustments,
ledger consistency), purchase-order lifecycles (including concurrent receive),
the role matrix, Zod schemas, and query scoping.

## Deploying to Vercel (optional — not currently deployed)

Everything is pre-wired (`npm run build` regenerates the Prisma client,
`engines` pins Node ≥ 22), but the app is **not hosted anywhere today**;
this section is a record of the one-time setup if you ever want to:

```bash
npx vercel login                      # browser auth
npx vercel link                       # create/link the project

# environment variables (production)
npx vercel env add DATABASE_URL production   # paste the pooled Neon URL from .env.local
npx vercel env add AUTH_SECRET production    # openssl rand -base64 32

npm run deploy                        # deploys to production
```

Notes:

- Use the **pooled** Neon URL (`…-pooler…`) for `DATABASE_URL` — direct
  connections don't work well from serverless functions.
- Migrations are applied from your machine (`npm run db:migrate`), not at
  build time, so the deploy never touches the schema.
- `trustHost: true` is already set, so the app works on `*.vercel.app`
  without `AUTH_URL`; add it later if you attach a custom domain.

## Roadmap (v2)

- Barcode scanning
- Sales integration → true “what's selling” reporting
- Invites by email, audit log page, notifications for low stock

## Notes

- Quantities are `Decimal(14, 3)` — items, kilograms, and everything between.
- Stock below zero is blocked at three layers: service validation, guarded SQL, `CHECK` constraints.
- Built with Next.js 16 Cache Components: session reads stream behind `<Suspense>`, API routes use `connection()` to stay request-time.

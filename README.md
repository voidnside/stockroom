# Stockroom

Inventory management for small businesses — track products, suppliers, and every stock change in one place, with low-stock alerts and a live dashboard.

Built as a portfolio project to demonstrate **relational data modeling, role-based access, transactional stock updates, and useful reporting**.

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
| Database  | PostgreSQL (Neon) + Prisma 7 |
| Auth      | Auth.js v5 (credentials, JWT sessions) |
| Validation| Zod at every API boundary |
| Styling   | Tailwind CSS 4 |
| Caching   | Cache Components (`use cache: private` session reads, streaming via Suspense) |

## Getting started

```bash
# 1. Environment — copy and fill in .env.local
#    DATABASE_URL  = your Neon/Postgres connection string
#    AUTH_SECRET   = generate with: openssl rand -base64 32

# 2. Install
npm install

# 3. Migrate + generate client + seed demo data
npx prisma migrate dev
npx prisma generate
npm run db:seed

# 4. Run
npm run dev
```

### Demo accounts (after seeding)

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
POST   /api/products/:id/adjustments      record stock change (RESTOCK, SALE, …)
GET    /api/products/:id/movements        append-only history
GET/POST /api/suppliers                   list / create
PATCH  /api/suppliers/:id                 update
GET    /api/dashboard/summary             counts + low-stock + recent activity
GET/POST /api/workspaces                  list mine / create
POST   /api/workspaces/active             switch active workspace
GET/POST /api/workspaces/:id/members      list / add members (OWNER only)
POST   /api/register                      create account + first workspace
```

All endpoints re-check the session and workspace membership server-side — the UI never decides permissions.

## Roadmap (v2)

- CSV import and barcode scanning
- Purchase orders linked to restock movements
- Sales integration → true “what's selling” reporting
- Invites by email, audit log page, notifications for low stock

## Notes

- Quantities are `Decimal(14, 3)` — items, kilograms, and everything between.
- Stock below zero is blocked at three layers: service validation, guarded SQL, `CHECK` constraints.
- Built with Next.js 16 Cache Components: session reads stream behind `<Suspense>`, API routes use `connection()` to stay request-time.

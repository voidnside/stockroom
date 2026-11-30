/**
 * Demo data: run with `npm run db:seed` (after migrations).
 *
 * Creates two accounts (owner + staff), one workspace, suppliers, and a
 * product catalog with a believable movement history — including low-stock
 * and out-of-stock items for the dashboard.
 */
import { config as loadEnv } from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

loadEnv({ path: [".env.local", ".env"] });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

type SeedMove = { delta: number; reason: "RESTOCK" | "SALE" | "DAMAGE" | "CORRECTION" | "RETURN"; note?: string; days: number };

type SeedProduct = {
  name: string;
  sku: string;
  unit: string;
  threshold: number;
  initial: number;
  supplier?: string;
  moves?: SeedMove[];
};

const PRODUCTS: SeedProduct[] = [
  {
    name: "Cordless Drill 18V",
    sku: "TOOL-001",
    unit: "unit",
    threshold: 5,
    initial: 24,
    supplier: "Toolcraft Distribution",
    moves: [
      { delta: -6, reason: "SALE", note: "Order #1042", days: 12 },
      { delta: -4, reason: "SALE", note: "Order #1051", days: 6 },
      { delta: 10, reason: "RESTOCK", note: "PO-2201", days: 3 },
      { delta: -7, reason: "SALE", note: "Order #1063", days: 1 },
    ],
  },
  {
    name: "Hex Bolts M8 × 40 (box of 100)",
    sku: "FAST-0840",
    unit: "box",
    threshold: 8,
    initial: 30,
    supplier: "Ironhold Fasteners",
    moves: [
      { delta: -12, reason: "SALE", note: "Trade counter", days: 9 },
      { delta: -10, reason: "SALE", note: "Order #1057", days: 4 },
    ],
  },
  {
    name: "Wood Glue 500ml",
    sku: "GLUE-500",
    unit: "bottle",
    threshold: 10,
    initial: 40,
    supplier: "Adhesive Co.",
    moves: [
      { delta: -18, reason: "SALE", note: "Weekend promo", days: 7 },
      { delta: -14, reason: "SALE", note: "Order #1060", days: 2 },
      { delta: -5, reason: "SALE", note: "Order #1066", days: 0 },
    ],
  },
  {
    name: "Safety Gloves (pair)",
    sku: "SAF-001",
    unit: "pair",
    threshold: 12,
    initial: 60,
    supplier: "Toolcraft Distribution",
    moves: [
      { delta: -24, reason: "SALE", note: "Bulk order", days: 10 },
      { delta: -14, reason: "SALE", note: "Order #1059", days: 5 },
      { delta: -15, reason: "SALE", note: "Order #1065", days: 1 },
      { delta: -3, reason: "DAMAGE", note: "Water damaged carton", days: 1 },
    ],
  },
  {
    name: "Steel Tape Measure 5m",
    sku: "TOOL-0142",
    unit: "unit",
    threshold: 6,
    initial: 18,
    supplier: "Toolcraft Distribution",
    moves: [{ delta: -18, reason: "SALE", note: "Order #1061", days: 3 }],
  },
  {
    name: "Portland Cement 25kg",
    sku: "MATL-0025",
    unit: "bag",
    threshold: 15,
    initial: 48,
    supplier: "BuildRight Materials",
    moves: [
      { delta: -20, reason: "SALE", note: "Order #1055", days: 8 },
      { delta: -14, reason: "SALE", note: "Order #1064", days: 2 },
    ],
  },
  {
    name: "Paint Roller Set",
    sku: "PAINT-010",
    unit: "set",
    threshold: 4,
    initial: 12,
    supplier: "Adhesive Co.",
    moves: [
      { delta: -5, reason: "SALE", note: "Order #1058", days: 5 },
      { delta: -3, reason: "SALE", note: "Order #1062", days: 3 },
      { delta: -4, reason: "SALE", note: "Order #1067", days: 1 },
    ],
  },
  {
    name: "Extension Cord 10m",
    sku: "ELEC-0010",
    unit: "unit",
    threshold: 5,
    initial: 16,
    supplier: "Wire & Watt",
    moves: [
      { delta: -6, reason: "SALE", note: "Order #1053", days: 6 },
      { delta: -1, reason: "RETURN", note: "Faulty unit swapped", days: 2 },
      { delta: -6, reason: "SALE", note: "Order #1068", days: 0 },
    ],
  },
  {
    name: "Copper Pipe 15mm × 3m",
    sku: "PLMB-0015",
    unit: "length",
    threshold: 10,
    initial: 40,
    supplier: "BuildRight Materials",
    moves: [
      { delta: -22, reason: "SALE", note: "Order #1056", days: 7 },
      { delta: -5, reason: "CORRECTION", note: "Counted twice, adjusted", days: 4 },
    ],
  },
  {
    name: "LED Bulb E27 9W",
    sku: "ELEC-0279",
    unit: "unit",
    threshold: 20,
    initial: 90,
    supplier: "Wire & Watt",
    moves: [
      { delta: -35, reason: "SALE", note: "Order #1054", days: 9 },
      { delta: -20, reason: "SALE", note: "Order #1069", days: 0 },
    ],
  },
  {
    name: "Sandpaper Assortment (pack)",
    sku: "ABR-0005",
    unit: "pack",
    threshold: 6,
    initial: 25,
    moves: [
      { delta: -14, reason: "SALE", note: "Order #1052", days: 6 },
      { delta: -3, reason: "DAMAGE", note: "Torn packaging", days: 3 },
    ],
  },
  {
    name: "Caulk Silicone Clear",
    sku: "ADH-0001",
    unit: "tube",
    threshold: 8,
    initial: 36,
    supplier: "Adhesive Co.",
    moves: [{ delta: -16, reason: "SALE", note: "Order #1050", days: 11 }],
  },
  // Decimal quantity demo: sold by weight.
  {
    name: "Bulk Screws (loose, per kg)",
    sku: "FAST-KG01",
    unit: "kg",
    threshold: 5,
    initial: 22.5,
    supplier: "Ironhold Fasteners",
    moves: [
      { delta: -4.25, reason: "SALE", note: "Trade counter", days: 8 },
      { delta: -6.75, reason: "SALE", note: "Order #1059", days: 5 },
      { delta: -5.5, reason: "SALE", note: "Order #1066", days: 1 },
    ],
  },
];

async function main() {
  const email = "demo@stockroom.dev";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Seed data already present — nothing to do.");
    return;
  }

  const passwordHash = await bcrypt.hash("stockroom123", 12);

  const owner = await prisma.user.create({
    data: { name: "Demo Owner", email, passwordHash },
  });
  const staff = await prisma.user.create({
    data: { name: "Sam Staff", email: "staff@stockroom.dev", passwordHash },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "Corner Hardware",
      memberships: {
        create: [
          { userId: owner.id, role: "OWNER" },
          { userId: staff.id, role: "STAFF" },
        ],
      },
    },
  });

  const supplierNames = [
    {
      name: "Toolcraft Distribution",
      email: "sales@toolcraft.example",
      phone: "+1 555 0142",
      notes: "Net-30 terms, 2-day lead time",
    },
    {
      name: "Ironhold Fasteners",
      email: "orders@ironhold.example",
      website: "https://ironhold.example",
    },
    {
      name: "BuildRight Materials",
      email: "supply@buildright.example",
      phone: "+1 555 0199",
      notes: "Deliveries before 7am only",
    },
    { name: "Adhesive Co.", email: "hello@adhesive.example" },
    { name: "Wire & Watt", email: "trade@wirewatt.example" },
  ];

  const suppliers = new Map<string, string>();
  for (const supplier of supplierNames) {
    const created = await prisma.supplier.create({
      data: { ...supplier, workspaceId: workspace.id },
    });
    suppliers.set(supplier.name, created.id);
  }

  let movementCount = 0;

  for (const seed of PRODUCTS) {
    const product = await prisma.product.create({
      data: {
        workspaceId: workspace.id,
        supplierId: seed.supplier ? suppliers.get(seed.supplier) : null,
        name: seed.name,
        sku: seed.sku,
        unit: seed.unit,
        quantity: seed.initial,
        lowStockThreshold: seed.threshold,
      },
    });

    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        userId: owner.id,
        reason: "INITIAL",
        delta: seed.initial,
        quantityAfter: seed.initial,
        note: "Opening balance",
        createdAt: daysAgo(30),
      },
    });
    movementCount += 1;

    let balance = seed.initial;
    for (const move of seed.moves ?? []) {
      balance = Math.round((balance + move.delta) * 1000) / 1000;
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          userId: move.reason === "DAMAGE" ? staff.id : owner.id,
          reason: move.reason,
          delta: move.delta,
          quantityAfter: balance,
          note: move.note,
          createdAt: daysAgo(move.days),
        },
      });
      movementCount += 1;
    }

    // The ledger must explain the stored balance.
    await prisma.product.update({
      where: { id: product.id },
      data: { quantity: balance, updatedAt: daysAgo(0) },
    });
  }

  console.log(
    `Seeded workspace "${workspace.name}" with ${suppliers.size} suppliers, ` +
      `${PRODUCTS.length} products and ${movementCount} stock movements.`,
  );
  console.log("Login → demo@stockroom.dev / stockroom123 (owner)");
  console.log("       → staff@stockroom.dev / stockroom123 (staff)");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });

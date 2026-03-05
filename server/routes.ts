import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { authenticate, signToken, AuthRequest } from "./auth.js";
import {
  users, userRoles, customers, vendors, items, taxRates, accounts,
  quotations, quotationItems, salesOrders, salesOrderItems, deliveryChallans, deliveryChallanItems,
  invoices, invoiceItems, creditNotes, creditNoteItems,
  purchaseOrders, purchaseOrderItems, bills, billItems, vendorCredits, vendorCreditItems,
  paymentsReceived, paymentsMade, expenses, journalEntries, journalEntryLines,
  stockMovements, documentSequences, gstSettings, companies, invoiceSettings,
  activityLogs, itemCategories, units, priceLists, priceListItems, warehouses,
  warehouseStock, inventoryAdjustments, inventoryAdjustmentItems, stockTransfers, stockTransferItems,
  bankAccounts, gstReturns, posSessions, posOrders,
  recurringInvoices, recurringBills, paymentAllocations, salesReturns, purchaseReturns,
  workflows, notifications, authSessions, authAuditLogs,
} from "../shared/schema.js";
import { eq, desc, asc, and, lte, sql } from "drizzle-orm";

const router = Router();

// ===== HELPER: Generate Document Number =====
async function generateDocNumber(docType: string): Promise<string> {
  const [seq] = await db.select().from(documentSequences).where(eq(documentSequences.documentType, docType)).limit(1);
  if (!seq) throw new Error(`Document sequence not found: ${docType}`);
  const num = seq.nextNumber;
  const padded = String(num).padStart(seq.padding, "0");
  await db.update(documentSequences).set({ nextNumber: num + 1 }).where(eq(documentSequences.id, seq.id));
  return seq.prefix + padded;
}

// ===== HELPER: Update stock =====
async function updateStock(itemId: string, qty: number, movementType: any, cost: number, refId: string, refType: string, userId?: string) {
  const [item] = await db.select().from(items).where(eq(items.id, itemId)).limit(1);
  if (!item) return;
  const isInflow = ["purchase", "vendor_credit"].includes(movementType);
  const newStock = Number(item.currentStock) + (isInflow ? qty : -qty);
  await db.update(items).set({ currentStock: String(newStock) }).where(eq(items.id, itemId));
  await db.insert(stockMovements).values({
    itemId, movementType, quantity: String(qty), costPrice: String(cost),
    referenceId: refId, referenceType: refType, createdBy: userId,
  });
}

// ===== AUTH ROUTES =====
router.post("/auth/signup", async (req, res) => {
  try {
    const { email, password, displayName } = req.body;
    const ipAddress = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null;
    const userAgent = (req.headers["user-agent"] as string) || null;
    if (!email || !password) { res.status(400).json({ error: "Email and password required" }); return; }

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      await db.insert(authAuditLogs).values({
        email,
        eventType: "signup",
        success: false,
        message: "Email already registered",
        ipAddress,
        userAgent,
      });
      res.status(400).json({ error: "Email already registered" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(users).values({ email, passwordHash, displayName }).returning();

    // First user = admin, otherwise viewer
    const [anyRole] = await db.select().from(userRoles).limit(1);
    const role = anyRole ? "viewer" : "admin";
    await db.insert(userRoles).values({ userId: user.id, role: role as any });

    const token = signToken({ id: user.id, email: user.email, role });
    await db.insert(authSessions).values({
      userId: user.id,
      jwtToken: token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ipAddress,
      userAgent,
    });
    await db.insert(authAuditLogs).values({
      userId: user.id,
      email: user.email,
      eventType: "signup",
      success: true,
      message: "Signup successful",
      ipAddress,
      userAgent,
    });
    res.json({ token, user: { id: user.id, email: user.email, displayName: user.displayName, role } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/auth/signin", async (req, res) => {
  try {
    const { email, password } = req.body;
    const ipAddress = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null;
    const userAgent = (req.headers["user-agent"] as string) || null;
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await db.insert(authAuditLogs).values({
        email,
        eventType: "signin",
        success: false,
        message: "Invalid email or password",
        ipAddress,
        userAgent,
      });
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    const [roleRow] = await db.select().from(userRoles).where(eq(userRoles.userId, user.id)).limit(1);
    const token = signToken({ id: user.id, email: user.email, role: roleRow?.role });
    await db.insert(authSessions).values({
      userId: user.id,
      jwtToken: token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ipAddress,
      userAgent,
    });
    await db.insert(authAuditLogs).values({
      userId: user.id,
      email: user.email,
      eventType: "signin",
      success: true,
      message: "Signin successful",
      ipAddress,
      userAgent,
    });
    res.json({ token, user: { id: user.id, email: user.email, displayName: user.displayName, role: roleRow?.role } });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/auth/me", authenticate, async (req: AuthRequest, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    res.json({ id: user.id, email: user.email, displayName: user.displayName, role: req.user!.role });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ===== CUSTOMERS =====
router.get("/customers", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(customers).orderBy(desc(customers.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/customers/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(customers).where(eq(customers.id, req.params.id));
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/customers", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(customers).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/customers/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(customers).set(req.body).where(eq(customers.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/customers/:id", authenticate, async (req, res) => {
  try {
    await db.delete(customers).where(eq(customers.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/customers/:id/ledger", authenticate, async (req, res) => {
  try {
    const cid = req.params.id;
    const [invRows, pmtRows, cnRows] = await Promise.all([
      db.select({ id: invoices.id, document_number: invoices.documentNumber, date: invoices.date, total: invoices.total, balance_due: invoices.balanceDue, status: invoices.status }).from(invoices).where(eq(invoices.customerId, cid)).orderBy(desc(invoices.date)),
      db.select({ id: paymentsReceived.id, payment_number: paymentsReceived.paymentNumber, date: paymentsReceived.date, amount: paymentsReceived.amount, payment_mode: paymentsReceived.paymentMode }).from(paymentsReceived).where(eq(paymentsReceived.customerId, cid)).orderBy(desc(paymentsReceived.date)),
      db.select({ id: creditNotes.id, document_number: creditNotes.documentNumber, date: creditNotes.date, total: creditNotes.total, status: creditNotes.status }).from(creditNotes).where(eq(creditNotes.customerId, cid)).orderBy(desc(creditNotes.date)),
    ]);
    res.json({ invoices: invRows, payments: pmtRows, creditNotes: cnRows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== VENDORS =====
router.get("/vendors", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(vendors).orderBy(desc(vendors.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/vendors/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(vendors).where(eq(vendors.id, req.params.id));
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/vendors", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(vendors).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/vendors/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(vendors).set(req.body).where(eq(vendors.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/vendors/:id", authenticate, async (req, res) => {
  try {
    await db.delete(vendors).where(eq(vendors.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/vendors/:id/ledger", authenticate, async (req, res) => {
  try {
    const vid = req.params.id;
    const [billRows, pmtRows] = await Promise.all([
      db.select({ id: bills.id, document_number: bills.documentNumber, date: bills.date, total: bills.total, balance_due: bills.balanceDue, status: bills.status }).from(bills).where(eq(bills.vendorId, vid)).orderBy(desc(bills.date)),
      db.select({ id: paymentsMade.id, payment_number: paymentsMade.paymentNumber, date: paymentsMade.date, amount: paymentsMade.amount, payment_mode: paymentsMade.paymentMode }).from(paymentsMade).where(eq(paymentsMade.vendorId, vid)).orderBy(desc(paymentsMade.date)),
    ]);
    res.json({ bills: billRows, payments: pmtRows });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== ITEMS =====
router.get("/items", authenticate, async (req, res) => {
  try {
    const data = await db.query.items.findMany({
      with: { taxRates: { columns: { name: true, rate: true } } },
      orderBy: [desc(items.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/items/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.items.findFirst({
      where: eq(items.id, req.params.id),
      with: { taxRates: { columns: { name: true, rate: true } } },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/items", authenticate, async (req: AuthRequest, res) => {
  try {
    const body = { ...req.body, currentStock: req.body.opening_stock || req.body.currentStock || 0, createdBy: req.user!.id };
    const [data] = await db.insert(items).values(body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/items/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(items).set(req.body).where(eq(items.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/items/:id", authenticate, async (req, res) => {
  try {
    await db.delete(items).where(eq(items.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/items/:id/stock", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(stockMovements).where(eq(stockMovements.itemId, req.params.id)).orderBy(desc(stockMovements.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== TAX RATES =====
router.get("/tax-rates", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(taxRates).orderBy(asc(taxRates.rate));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/tax-rates", authenticate, async (req, res) => {
  try {
    const [data] = await db.insert(taxRates).values(req.body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/tax-rates/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(taxRates).set(req.body).where(eq(taxRates.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/tax-rates/:id", authenticate, async (req, res) => {
  try {
    await db.delete(taxRates).where(eq(taxRates.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== ACCOUNTS =====
router.get("/accounts", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(accounts).orderBy(asc(accounts.code));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/accounts/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(accounts).where(eq(accounts.id, req.params.id));
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/accounts", authenticate, async (req, res) => {
  try {
    const [data] = await db.insert(accounts).values(req.body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/accounts/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(accounts).set(req.body).where(eq(accounts.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/accounts/:id", authenticate, async (req, res) => {
  try {
    await db.delete(accounts).where(eq(accounts.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== QUOTATIONS =====
router.get("/quotations", authenticate, async (req, res) => {
  try {
    const data = await db.query.quotations.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(quotations.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/quotations/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.quotations.findFirst({
      where: eq(quotations.id, req.params.id),
      with: {
        customers: { columns: { name: true, gstin: true, billingAddress: true, state: true } },
        quotationItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/quotations", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...quotation } = req.body;
    const docNum = await generateDocNumber("quotation");
    const [doc] = await db.insert(quotations).values({ ...quotation, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(quotationItems).values(lineItems.map((item: any, i: number) => ({ ...item, quotationId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/quotations/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...quotation } = req.body;
    const [doc] = await db.update(quotations).set(quotation).where(eq(quotations.id, req.params.id)).returning();
    if (lineItems !== undefined) {
      await db.delete(quotationItems).where(eq(quotationItems.quotationId, req.params.id));
      if (lineItems.length > 0) {
        await db.insert(quotationItems).values(lineItems.map((item: any, i: number) => ({ ...item, quotationId: req.params.id, sortOrder: i })));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/quotations/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(quotations).set({ status: req.body.status }).where(eq(quotations.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/quotations/:id", authenticate, async (req, res) => {
  try {
    await db.delete(quotations).where(eq(quotations.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== SALES ORDERS =====
router.get("/sales-orders", authenticate, async (req, res) => {
  try {
    const data = await db.query.salesOrders.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(salesOrders.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/sales-orders/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.salesOrders.findFirst({
      where: eq(salesOrders.id, req.params.id),
      with: {
        customers: { columns: { name: true, gstin: true, billingAddress: true, state: true } },
        salesOrderItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/sales-orders", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...order } = req.body;
    const docNum = await generateDocNumber("sales_order");
    const [doc] = await db.insert(salesOrders).values({ ...order, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(salesOrderItems).values(lineItems.map((item: any, i: number) => ({ ...item, salesOrderId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/sales-orders/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...order } = req.body;
    const [doc] = await db.update(salesOrders).set(order).where(eq(salesOrders.id, req.params.id)).returning();
    if (lineItems !== undefined) {
      await db.delete(salesOrderItems).where(eq(salesOrderItems.salesOrderId, req.params.id));
      if (lineItems.length > 0) {
        await db.insert(salesOrderItems).values(lineItems.map((item: any, i: number) => ({ ...item, salesOrderId: req.params.id, sortOrder: i })));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/sales-orders/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(salesOrders).set({ status: req.body.status }).where(eq(salesOrders.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/sales-orders/:id", authenticate, async (req, res) => {
  try {
    await db.delete(salesOrders).where(eq(salesOrders.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== INVOICES =====
router.get("/invoices", authenticate, async (req, res) => {
  try {
    const data = await db.query.invoices.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(invoices.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/invoices/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.invoices.findFirst({
      where: eq(invoices.id, req.params.id),
      with: {
        customers: { columns: { name: true, gstin: true, billingAddress: true, state: true } },
        invoiceItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/invoices", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...invoice } = req.body;
    const docNum = await generateDocNumber("invoice");
    const [doc] = await db.insert(invoices).values({
      ...invoice, documentNumber: docNum, balanceDue: invoice.total, createdBy: req.user!.id
    }).returning();
    if (lineItems?.length > 0) {
      await db.insert(invoiceItems).values(lineItems.map((item: any, i: number) => ({ ...item, invoiceId: doc.id, sortOrder: i })));
      for (const item of lineItems) {
        await updateStock(item.item_id || item.itemId, Number(item.quantity), "sale", Number(item.rate), doc.id, "invoice", req.user!.id);
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/invoices/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...invoice } = req.body;
    const [doc] = await db.update(invoices).set(invoice).where(eq(invoices.id, req.params.id)).returning();
    if (lineItems !== undefined) {
      await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, req.params.id));
      if (lineItems.length > 0) {
        await db.insert(invoiceItems).values(lineItems.map((item: any, i: number) => ({ ...item, invoiceId: req.params.id, sortOrder: i })));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/invoices/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(invoices).set({ status: req.body.status }).where(eq(invoices.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/invoices/:id", authenticate, async (req, res) => {
  try {
    await db.delete(invoices).where(eq(invoices.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PURCHASE ORDERS =====
router.get("/purchase-orders", authenticate, async (req, res) => {
  try {
    const data = await db.query.purchaseOrders.findMany({
      with: { vendors: { columns: { name: true } } },
      orderBy: [desc(purchaseOrders.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/purchase-orders/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.purchaseOrders.findFirst({
      where: eq(purchaseOrders.id, req.params.id),
      with: {
        vendors: { columns: { name: true, gstin: true, address: true, state: true } },
        purchaseOrderItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/purchase-orders", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...po } = req.body;
    const docNum = await generateDocNumber("purchase_order");
    const [doc] = await db.insert(purchaseOrders).values({ ...po, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(purchaseOrderItems).values(lineItems.map((item: any, i: number) => ({ ...item, purchaseOrderId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/purchase-orders/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...po } = req.body;
    const [doc] = await db.update(purchaseOrders).set(po).where(eq(purchaseOrders.id, req.params.id)).returning();
    if (lineItems !== undefined) {
      await db.delete(purchaseOrderItems).where(eq(purchaseOrderItems.purchaseOrderId, req.params.id));
      if (lineItems.length > 0) {
        await db.insert(purchaseOrderItems).values(lineItems.map((item: any, i: number) => ({ ...item, purchaseOrderId: req.params.id, sortOrder: i })));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/purchase-orders/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(purchaseOrders).set({ status: req.body.status }).where(eq(purchaseOrders.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/purchase-orders/:id", authenticate, async (req, res) => {
  try {
    await db.delete(purchaseOrders).where(eq(purchaseOrders.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== BILLS =====
router.get("/bills", authenticate, async (req, res) => {
  try {
    const data = await db.query.bills.findMany({
      with: { vendors: { columns: { name: true } } },
      orderBy: [desc(bills.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/bills/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.bills.findFirst({
      where: eq(bills.id, req.params.id),
      with: {
        vendors: { columns: { name: true, gstin: true, address: true, state: true } },
        billItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/bills", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...bill } = req.body;
    const docNum = await generateDocNumber("bill");
    const [doc] = await db.insert(bills).values({ ...bill, documentNumber: docNum, balanceDue: bill.total, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(billItems).values(lineItems.map((item: any, i: number) => ({ ...item, billId: doc.id, sortOrder: i })));
      for (const item of lineItems) {
        await updateStock(item.item_id || item.itemId, Number(item.quantity), "purchase", Number(item.rate), doc.id, "bill", req.user!.id);
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/bills/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...bill } = req.body;
    const [doc] = await db.update(bills).set(bill).where(eq(bills.id, req.params.id)).returning();
    if (lineItems !== undefined) {
      await db.delete(billItems).where(eq(billItems.billId, req.params.id));
      if (lineItems.length > 0) {
        await db.insert(billItems).values(lineItems.map((item: any, i: number) => ({ ...item, billId: req.params.id, sortOrder: i })));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/bills/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(bills).set({ status: req.body.status }).where(eq(bills.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/bills/:id", authenticate, async (req, res) => {
  try {
    await db.delete(bills).where(eq(bills.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== CREDIT NOTES =====
router.get("/credit-notes", authenticate, async (req, res) => {
  try {
    const data = await db.query.creditNotes.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(creditNotes.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/credit-notes/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.creditNotes.findFirst({
      where: eq(creditNotes.id, req.params.id),
      with: {
        customers: { columns: { name: true, gstin: true, billingAddress: true, state: true } },
        creditNoteItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/credit-notes", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...cn } = req.body;
    const docNum = await generateDocNumber("credit_note");
    const [doc] = await db.insert(creditNotes).values({ ...cn, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(creditNoteItems).values(lineItems.map((item: any, i: number) => ({ ...item, creditNoteId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/credit-notes/:id", authenticate, async (req, res) => {
  try {
    await db.delete(creditNotes).where(eq(creditNotes.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== VENDOR CREDITS =====
router.get("/vendor-credits", authenticate, async (req, res) => {
  try {
    const data = await db.query.vendorCredits.findMany({
      with: { vendors: { columns: { name: true } } },
      orderBy: [desc(vendorCredits.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/vendor-credits/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.vendorCredits.findFirst({
      where: eq(vendorCredits.id, req.params.id),
      with: {
        vendors: { columns: { name: true, gstin: true, address: true, state: true } },
        vendorCreditItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/vendor-credits", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...vc } = req.body;
    const docNum = await generateDocNumber("vendor_credit");
    const [doc] = await db.insert(vendorCredits).values({ ...vc, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(vendorCreditItems).values(lineItems.map((item: any, i: number) => ({ ...item, vendorCreditId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/vendor-credits/:id", authenticate, async (req, res) => {
  try {
    await db.delete(vendorCredits).where(eq(vendorCredits.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== DELIVERY CHALLANS =====
router.get("/delivery-challans", authenticate, async (req, res) => {
  try {
    const data = await db.query.deliveryChallans.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(deliveryChallans.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/delivery-challans/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.deliveryChallans.findFirst({
      where: eq(deliveryChallans.id, req.params.id),
      with: {
        customers: { columns: { name: true, gstin: true, billingAddress: true, state: true } },
        deliveryChallanItems: { with: { items: { columns: { name: true, hsnCode: true } } } },
      },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/delivery-challans", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...dc } = req.body;
    const docNum = await generateDocNumber("delivery_challan");
    const [doc] = await db.insert(deliveryChallans).values({ ...dc, documentNumber: docNum, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(deliveryChallanItems).values(lineItems.map((item: any, i: number) => ({ ...item, deliveryChallanId: doc.id, sortOrder: i })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/delivery-challans/:id", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...dc } = req.body;
    const [doc] = await db.update(deliveryChallans).set(dc).where(eq(deliveryChallans.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.patch("/delivery-challans/:id/status", authenticate, async (req, res) => {
  try {
    const [doc] = await db.update(deliveryChallans).set({ status: req.body.status }).where(eq(deliveryChallans.id, req.params.id)).returning();
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/delivery-challans/:id", authenticate, async (req, res) => {
  try {
    await db.delete(deliveryChallans).where(eq(deliveryChallans.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PAYMENTS RECEIVED =====
router.get("/payments-received", authenticate, async (req, res) => {
  try {
    const data = await db.query.paymentsReceived.findMany({
      with: { customers: { columns: { name: true } }, invoices: { columns: { documentNumber: true } } },
      orderBy: [desc(paymentsReceived.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/payments-received", authenticate, async (req: AuthRequest, res) => {
  try {
    const payment = req.body;
    const docNum = await generateDocNumber("payment_received");
    const [doc] = await db.insert(paymentsReceived).values({ ...payment, paymentNumber: docNum, createdBy: req.user!.id }).returning();

    if (payment.invoiceId || payment.invoice_id) {
      const invId = payment.invoiceId || payment.invoice_id;
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, invId)).limit(1);
      if (inv) {
        const newBalance = Math.max(0, Number(inv.balanceDue) - Number(payment.amount));
        await db.update(invoices).set({ balanceDue: String(newBalance), status: (newBalance === 0 ? "paid" : "partial") as any }).where(eq(invoices.id, invId));
      }
    }

    const [cust] = await db.select().from(customers).where(eq(customers.id, payment.customerId || payment.customer_id)).limit(1);
    if (cust) {
      await db.update(customers).set({ outstandingBalance: String(Math.max(0, Number(cust.outstandingBalance) - Number(payment.amount))) }).where(eq(customers.id, cust.id));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/payments-received/:id", authenticate, async (req, res) => {
  try {
    await db.delete(paymentsReceived).where(eq(paymentsReceived.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PAYMENTS MADE =====
router.get("/payments-made", authenticate, async (req, res) => {
  try {
    const data = await db.query.paymentsMade.findMany({
      with: { vendors: { columns: { name: true } }, bills: { columns: { documentNumber: true } } },
      orderBy: [desc(paymentsMade.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/payments-made", authenticate, async (req: AuthRequest, res) => {
  try {
    const payment = req.body;
    const docNum = await generateDocNumber("payment_made");
    const [doc] = await db.insert(paymentsMade).values({ ...payment, paymentNumber: docNum, createdBy: req.user!.id }).returning();

    if (payment.billId || payment.bill_id) {
      const billId = payment.billId || payment.bill_id;
      const [bill] = await db.select().from(bills).where(eq(bills.id, billId)).limit(1);
      if (bill) {
        const newBalance = Math.max(0, Number(bill.balanceDue) - Number(payment.amount));
        await db.update(bills).set({ balanceDue: String(newBalance), status: (newBalance === 0 ? "paid" : "partial") as any }).where(eq(bills.id, billId));
      }
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/payments-made/:id", authenticate, async (req, res) => {
  try {
    await db.delete(paymentsMade).where(eq(paymentsMade.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== EXPENSES =====
router.get("/expenses", authenticate, async (req, res) => {
  try {
    const data = await db.query.expenses.findMany({
      with: { vendors: { columns: { name: true } }, accounts: { columns: { name: true } } },
      orderBy: [desc(expenses.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/expenses", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(expenses).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/expenses/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(expenses).set(req.body).where(eq(expenses.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/expenses/:id", authenticate, async (req, res) => {
  try {
    await db.delete(expenses).where(eq(expenses.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== JOURNAL ENTRIES =====
router.get("/journal-entries", authenticate, async (req, res) => {
  try {
    const data = await db.query.journalEntries.findMany({
      with: { journalEntryLines: { with: { accounts: { columns: { name: true, code: true } } } } },
      orderBy: [desc(journalEntries.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/journal-entries/:id", authenticate, async (req, res) => {
  try {
    const data = await db.query.journalEntries.findFirst({
      where: eq(journalEntries.id, req.params.id),
      with: { journalEntryLines: { with: { accounts: { columns: { name: true, code: true } } } } },
    });
    if (!data) { res.status(404).json({ error: "Not found" }); return; }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/journal-entries", authenticate, async (req: AuthRequest, res) => {
  try {
    const { lines, ...entry } = req.body;
    const docNum = await generateDocNumber("journal_entry");
    const [doc] = await db.insert(journalEntries).values({
      ...entry, documentNumber: docNum, createdBy: req.user!.id,
    }).returning();
    if (lines?.length > 0) {
      await db.insert(journalEntryLines).values(lines.map((line: any) => ({ ...line, journalEntryId: doc.id })));
    }
    res.json(doc);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/journal-entries/:id", authenticate, async (req, res) => {
  try {
    await db.delete(journalEntries).where(eq(journalEntries.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== STOCK MOVEMENTS =====
router.get("/stock-movements", authenticate, async (req, res) => {
  try {
    const data = await db.query.stockMovements.findMany({
      with: { items: { columns: { name: true, sku: true } } },
      orderBy: [desc(stockMovements.createdAt)],
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== GST SETTINGS =====
router.get("/gst-settings", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(gstSettings).limit(1);
    res.json(data || null);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/gst-settings", authenticate, async (req, res) => {
  try {
    const [existing] = await db.select().from(gstSettings).limit(1);
    let data;
    if (existing) {
      [data] = await db.update(gstSettings).set(req.body).where(eq(gstSettings.id, existing.id)).returning();
    } else {
      [data] = await db.insert(gstSettings).values(req.body).returning();
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== DOCUMENT SEQUENCES =====
router.get("/document-sequences", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(documentSequences).orderBy(asc(documentSequences.documentType));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/document-sequences/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(documentSequences).set(req.body).where(eq(documentSequences.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== COMPANY =====
router.get("/company", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(companies).limit(1);
    res.json(data || null);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/company", authenticate, async (req: AuthRequest, res) => {
  try {
    const [existing] = await db.select().from(companies).limit(1);
    let data;
    if (existing) {
      [data] = await db.update(companies).set(req.body).where(eq(companies.id, existing.id)).returning();
    } else {
      [data] = await db.insert(companies).values({ ...req.body, createdBy: req.user!.id }).returning();
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== INVOICE SETTINGS =====
router.get("/invoice-settings", authenticate, async (req, res) => {
  try {
    const [data] = await db.select().from(invoiceSettings).limit(1);
    res.json(data || null);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/invoice-settings", authenticate, async (req, res) => {
  try {
    const [existing] = await db.select().from(invoiceSettings).limit(1);
    let data;
    if (existing) {
      [data] = await db.update(invoiceSettings).set(req.body).where(eq(invoiceSettings.id, existing.id)).returning();
    } else {
      [data] = await db.insert(invoiceSettings).values(req.body).returning();
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PROFILES =====
router.get("/profile", authenticate, async (req: AuthRequest, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
    res.json({ id: user.id, email: user.email, displayName: user.displayName, phone: user.phone });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/profile", authenticate, async (req: AuthRequest, res) => {
  try {
    const { displayName, phone } = req.body;
    const [user] = await db.update(users).set({ displayName, phone }).where(eq(users.id, req.user!.id)).returning();
    res.json({ id: user.id, email: user.email, displayName: user.displayName, phone: user.phone });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== USER ROLES =====
router.get("/user-roles", authenticate, async (req, res) => {
  try {
    const data = await db.select({
      id: userRoles.id,
      userId: userRoles.userId,
      role: userRoles.role,
      email: users.email,
      displayName: users.displayName,
    }).from(userRoles).leftJoin(users, eq(userRoles.userId, users.id));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/user-roles/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(userRoles).set({ role: req.body.role }).where(eq(userRoles.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== ACTIVITY LOGS =====
router.get("/activity-logs", authenticate, async (req, res) => {
  try {
    let query = db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).$dynamic();
    const data = await query.limit(50);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/activity-logs", authenticate, async (req: AuthRequest, res) => {
  try {
    await db.insert(activityLogs).values({ ...req.body, userId: req.user!.id });
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== ITEM CATEGORIES =====
router.get("/item-categories", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(itemCategories);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/item-categories", authenticate, async (req, res) => {
  try {
    const [data] = await db.insert(itemCategories).values(req.body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/item-categories/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(itemCategories).set(req.body).where(eq(itemCategories.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/item-categories/:id", authenticate, async (req, res) => {
  try {
    await db.delete(itemCategories).where(eq(itemCategories.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PRICE LISTS =====
router.get("/price-lists", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(priceLists);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/price-lists", authenticate, async (req, res) => {
  try {
    const { items: lineItems, ...pl } = req.body;
    const [data] = await db.insert(priceLists).values(pl).returning();
    if (lineItems?.length > 0) {
      await db.insert(priceListItems).values(lineItems.map((item: any) => ({ ...item, priceListId: data.id })));
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/price-lists/:id", authenticate, async (req, res) => {
  try {
    await db.delete(priceLists).where(eq(priceLists.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== WAREHOUSES =====
router.get("/warehouses", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(warehouses);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/warehouses", authenticate, async (req, res) => {
  try {
    const [data] = await db.insert(warehouses).values(req.body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/warehouses/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(warehouses).set(req.body).where(eq(warehouses.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/warehouses/:id", authenticate, async (req, res) => {
  try {
    await db.delete(warehouses).where(eq(warehouses.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== INVENTORY ADJUSTMENTS =====
router.get("/inventory-adjustments", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(inventoryAdjustments).orderBy(desc(inventoryAdjustments.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/inventory-adjustments", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...adj } = req.body;
    const [data] = await db.insert(inventoryAdjustments).values({ ...adj, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(inventoryAdjustmentItems).values(lineItems.map((item: any) => ({ ...item, adjustmentId: data.id })));
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== STOCK TRANSFERS =====
router.get("/stock-transfers", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(stockTransfers).orderBy(desc(stockTransfers.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/stock-transfers", authenticate, async (req: AuthRequest, res) => {
  try {
    const { items: lineItems, ...transfer } = req.body;
    const [data] = await db.insert(stockTransfers).values({ ...transfer, createdBy: req.user!.id }).returning();
    if (lineItems?.length > 0) {
      await db.insert(stockTransferItems).values(lineItems.map((item: any) => ({ ...item, transferId: data.id })));
    }
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== POS SESSIONS =====
router.get("/pos-sessions", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(posSessions).orderBy(desc(posSessions.openedAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/pos-sessions", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(posSessions).values({ ...req.body, openedBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/pos-sessions/:id", authenticate, async (req, res) => {
  try {
    const [data] = await db.update(posSessions).set(req.body).where(eq(posSessions.id, req.params.id)).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== POS ORDERS =====
router.get("/pos-orders", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(posOrders).orderBy(desc(posOrders.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/pos-orders", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(posOrders).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== RECURRING INVOICES =====
router.get("/recurring-invoices", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(recurringInvoices).orderBy(desc(recurringInvoices.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/recurring-invoices", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(recurringInvoices).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/recurring-invoices/:id", authenticate, async (req, res) => {
  try {
    await db.delete(recurringInvoices).where(eq(recurringInvoices.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== RECURRING BILLS =====
router.get("/recurring-bills", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(recurringBills).orderBy(desc(recurringBills.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/recurring-bills", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(recurringBills).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/recurring-bills/:id", authenticate, async (req, res) => {
  try {
    await db.delete(recurringBills).where(eq(recurringBills.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== SALES RETURNS =====
router.get("/sales-returns", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(salesReturns).orderBy(desc(salesReturns.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/sales-returns", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(salesReturns).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== PURCHASE RETURNS =====
router.get("/purchase-returns", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(purchaseReturns).orderBy(desc(purchaseReturns.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/purchase-returns", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(purchaseReturns).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== GST RETURNS =====
router.get("/gst-returns", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(gstReturns).orderBy(desc(gstReturns.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== WORKFLOWS =====
router.get("/workflows", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(workflows).orderBy(desc(workflows.createdAt));
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/workflows", authenticate, async (req: AuthRequest, res) => {
  try {
    const [data] = await db.insert(workflows).values({ ...req.body, createdBy: req.user!.id }).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/workflows/:id", authenticate, async (req, res) => {
  try {
    await db.delete(workflows).where(eq(workflows.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== BANK ACCOUNTS =====
router.get("/bank-accounts", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(bankAccounts);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/bank-accounts", authenticate, async (req, res) => {
  try {
    const [data] = await db.insert(bankAccounts).values(req.body).returning();
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ===== DASHBOARD =====
router.get("/dashboard/stats", authenticate, async (req, res) => {
  try {
    const [
      custCount,
      invCount,
      allInvoices,
      allBills,
      allItems,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(customers),
      db.select({ count: sql<number>`count(*)` }).from(invoices),
      db.select({ total: invoices.total, balanceDue: invoices.balanceDue, status: invoices.status }).from(invoices),
      db.select({ total: bills.total, balanceDue: bills.balanceDue, status: bills.status }).from(bills),
      db.select({ currentStock: items.currentStock, sellingRate: items.sellingRate, reorderLevel: items.reorderLevel }).from(items),
    ]);

    const totalSales = allInvoices.reduce((s, i) => s + Number(i.total), 0);
    const totalReceivables = allInvoices.reduce((s, i) => s + Number(i.balanceDue), 0);
    const totalPurchase = allBills.reduce((s, b) => s + Number(b.total), 0);
    const totalPayables = allBills.reduce((s, b) => s + Number(b.balanceDue), 0);
    const stockValue = allItems.reduce((s, i) => s + Number(i.currentStock) * Number(i.sellingRate), 0);
    const lowStockCount = allItems.filter(i => Number(i.currentStock) <= Number(i.reorderLevel)).length;

    res.json({
      totalSales, totalPurchase, totalReceivables, totalPayables,
      stockValue, lowStockCount,
      customerCount: Number(custCount[0]?.count || 0),
      invoiceCount: Number(invCount[0]?.count || 0),
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/dashboard/recent-invoices", authenticate, async (req, res) => {
  try {
    const data = await db.query.invoices.findMany({
      with: { customers: { columns: { name: true } } },
      orderBy: [desc(invoices.createdAt)],
      limit: 5,
    });
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/dashboard/low-stock", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(items).orderBy(asc(items.currentStock)).limit(20);
    const low = data.filter(i => Number(i.currentStock) <= Number(i.reorderLevel));
    res.json(low.slice(0, 5));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/invoice-items", authenticate, async (req, res) => {
  try {
    const data = await db.select().from(invoiceItems).limit(500);
    res.json(data);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;

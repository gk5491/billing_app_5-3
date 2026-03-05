import {
  mssqlTable,
  varchar,
  nvarchar,
  bit,
  int,
  bigint,
  decimal,
  datetime2,
  uniqueidentifier,
  date,
  text,
} from "drizzle-orm/mssql-core";
import { sql, relations } from "drizzle-orm";

// ─── Helpers ────────────────────────────────────────────────────────────────
const uuidPk = () =>
  uniqueidentifier("id")
    .primaryKey()
    .default(sql`NEWID()`);

const now = () =>
  datetime2("created_at")
    .notNull()
    .default(sql`GETDATE()`);

const updatedAt = () =>
  datetime2("updated_at")
    .notNull()
    .default(sql`GETDATE()`);

// ─── AUTH ─────────────────────────────────────────────────────────────────
export const users = mssqlTable("users", {
  id: uuidPk(),
  email: nvarchar("email", { length: 255 }).notNull().unique(),
  passwordHash: nvarchar("password_hash", { length: 500 }).notNull(),
  displayName: nvarchar("display_name", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  isActive: bit("is_active").notNull().default(true),
  createdAt: now(),
  updatedAt: updatedAt(),
});

// role: admin | accountant | sales | purchase | viewer
export const userRoles = mssqlTable("user_roles", {
  id: uuidPk(),
  userId: uniqueidentifier("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 50 }).notNull(), // admin|accountant|sales|purchase|viewer
  createdAt: now(),
});

export const authSessions = mssqlTable("auth_sessions", {
  id: uuidPk(),
  userId: uniqueidentifier("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  jwtToken: nvarchar("jwt_token", { length: 2000 }).notNull(),
  issuedAt: datetime2("issued_at").notNull().default(sql`GETDATE()`),
  expiresAt: datetime2("expires_at").notNull(),
  revokedAt: datetime2("revoked_at"),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: nvarchar("user_agent", { length: 500 }),
  createdAt: now(),
});

export const authAuditLogs = mssqlTable("auth_audit_logs", {
  id: uuidPk(),
  userId: uniqueidentifier("user_id").references(() => users.id),
  email: nvarchar("email", { length: 255 }),
  eventType: varchar("event_type", { length: 50 }).notNull(), // signup|signin|signout|password_reset
  success: bit("success").notNull().default(true),
  message: nvarchar("message", { length: 1000 }),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: nvarchar("user_agent", { length: 500 }),
  createdAt: now(),
});

export const passwordResets = mssqlTable("password_resets", {
  id: uuidPk(),
  userId: uniqueidentifier("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: nvarchar("token", { length: 255 }).notNull().unique(),
  expiresAt: datetime2("expires_at").notNull(),
  usedAt: datetime2("used_at"),
  createdAt: now(),
});

// ─── COMPANY / SETTINGS ────────────────────────────────────────────────────
export const companies = mssqlTable("companies", {
  id: uuidPk(),
  companyName: nvarchar("company_name", { length: 255 }).notNull(),
  gstin: varchar("gstin", { length: 20 }),
  pan: varchar("pan", { length: 20 }),
  address: nvarchar("address", { length: 500 }),
  city: nvarchar("city", { length: 100 }),
  state: nvarchar("state", { length: 100 }),
  pincode: varchar("pincode", { length: 10 }),
  phone: varchar("phone", { length: 20 }),
  email: nvarchar("email", { length: 255 }),
  website: nvarchar("website", { length: 255 }),
  logoUrl: nvarchar("logo_url", { length: 500 }),
  financialYearStart: int("financial_year_start").default(4),
  currency: varchar("currency", { length: 10 }).default("INR"),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const systemSettings = mssqlTable("system_settings", {
  id: uuidPk(),
  settingKey: varchar("setting_key", { length: 100 }).notNull().unique(),
  settingValue: nvarchar("setting_value", { length: 2000 }),
  description: nvarchar("description", { length: 500 }),
  updatedAt: updatedAt(),
});

export const invoiceSettings = mssqlTable("invoice_settings", {
  id: uuidPk(),
  templateId: varchar("template_id", { length: 50 }).notNull().default("modern"),
  showLogo: bit("show_logo").default(true),
  showSignature: bit("show_signature").default(true),
  footerText: nvarchar("footer_text", { length: 500 }).default("Thank you for your business!"),
  termsText: nvarchar("terms_text", { length: 2000 }),
  notesText: nvarchar("notes_text", { length: 2000 }),
  accentColor: varchar("accent_color", { length: 20 }).default("#3b82f6"),
  updatedAt: updatedAt(),
});

export const moduleSettings = mssqlTable("module_settings", {
  id: uuidPk(),
  moduleKey: varchar("module_key", { length: 50 }).notNull().unique(), // sales|purchase|inventory|expenses|accounting|gst|pos|reports|automation|settings
  settingsJson: nvarchar("settings_json", { length: 4000 }),
  updatedBy: uniqueidentifier("updated_by").references(() => users.id),
  updatedAt: updatedAt(),
});

// ─── ACCOUNTS (Chart of Accounts) ─────────────────────────────────────────
export const accounts = mssqlTable("accounts", {
  id: uuidPk(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  name: nvarchar("name", { length: 255 }).notNull(),
  accountType: varchar("account_type", { length: 50 }).notNull(), // asset|liability|equity|income|expense
  parentId: uniqueidentifier("parent_id"),
  isSystem: bit("is_system").notNull().default(false),
  balance: decimal("balance", { precision: 15, scale: 2 }).notNull().default("0"),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const bankAccounts = mssqlTable("bank_accounts", {
  id: uuidPk(),
  accountId: uniqueidentifier("account_id").references(() => accounts.id),
  bankName: nvarchar("bank_name", { length: 255 }).notNull(),
  accountNumber: varchar("account_number", { length: 50 }),
  ifscCode: varchar("ifsc_code", { length: 20 }),
  branchName: nvarchar("branch_name", { length: 255 }),
  currentBalance: decimal("current_balance", { precision: 15, scale: 2 }).notNull().default("0"),
  isActive: bit("is_active").default(true),
  createdAt: now(),
  updatedAt: updatedAt(),
});

// ─── TAX RATES ────────────────────────────────────────────────────────────
export const taxRates = mssqlTable("tax_rates", {
  id: uuidPk(),
  name: nvarchar("name", { length: 100 }).notNull(),
  rate: decimal("rate", { precision: 5, scale: 2 }).notNull(),
  taxType: varchar("tax_type", { length: 50 }).notNull(), // GST|IGST|exempt
  cgst: decimal("cgst", { precision: 5, scale: 2 }).notNull().default("0"),
  sgst: decimal("sgst", { precision: 5, scale: 2 }).notNull().default("0"),
  igst: decimal("igst", { precision: 5, scale: 2 }).notNull().default("0"),
  isDefault: bit("is_default").notNull().default(false),
  isActive: bit("is_active").notNull().default(true),
  createdAt: now(),
});

// ─── GST ──────────────────────────────────────────────────────────────────
export const gstSettings = mssqlTable("gst_settings", {
  id: uuidPk(),
  gstin: varchar("gstin", { length: 20 }),
  legalName: nvarchar("legal_name", { length: 255 }),
  tradeName: nvarchar("trade_name", { length: 255 }),
  state: nvarchar("state", { length: 100 }),
  stateCode: varchar("state_code", { length: 5 }),
  isComposition: bit("is_composition").notNull().default(false),
  reverseChargeApplicable: bit("reverse_charge_applicable").notNull().default(false),
  einvoiceEnabled: bit("einvoice_enabled").notNull().default(false),
  ewayBillEnabled: bit("eway_bill_enabled").notNull().default(false),
  updatedAt: updatedAt(),
});

export const gstReturns = mssqlTable("gst_returns", {
  id: uuidPk(),
  returnType: varchar("return_type", { length: 20 }).notNull(), // GSTR1|GSTR2A|GSTR3B
  period: varchar("period", { length: 10 }).notNull(), // YYYY-MM
  filingDate: date("filing_date"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  data: nvarchar("data", { length: 8000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

// ─── CUSTOMERS ────────────────────────────────────────────────────────────
export const customers = mssqlTable("customers", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  email: nvarchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  gstin: varchar("gstin", { length: 20 }),
  pan: varchar("pan", { length: 20 }),
  billingAddress: nvarchar("billing_address", { length: 1000 }),
  shippingAddress: nvarchar("shipping_address", { length: 1000 }),
  state: nvarchar("state", { length: 100 }),
  creditLimit: decimal("credit_limit", { precision: 15, scale: 2 }).default("0"),
  outstandingBalance: decimal("outstanding_balance", { precision: 15, scale: 2 }).notNull().default("0"),
  isActive: bit("is_active").notNull().default(true),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const customerContacts = mssqlTable("customer_contacts", {
  id: uuidPk(),
  customerId: uniqueidentifier("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  contactName: nvarchar("contact_name", { length: 255 }).notNull(),
  email: nvarchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  designation: nvarchar("designation", { length: 100 }),
  isPrimary: bit("is_primary").default(false),
  createdAt: now(),
});

// ─── VENDORS ──────────────────────────────────────────────────────────────
export const vendors = mssqlTable("vendors", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  email: nvarchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  gstin: varchar("gstin", { length: 20 }),
  pan: varchar("pan", { length: 20 }),
  address: nvarchar("address", { length: 1000 }),
  state: nvarchar("state", { length: 100 }),
  outstandingBalance: decimal("outstanding_balance", { precision: 15, scale: 2 }).notNull().default("0"),
  isActive: bit("is_active").notNull().default(true),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const vendorContacts = mssqlTable("vendor_contacts", {
  id: uuidPk(),
  vendorId: uniqueidentifier("vendor_id")
    .notNull()
    .references(() => vendors.id, { onDelete: "cascade" }),
  contactName: nvarchar("contact_name", { length: 255 }).notNull(),
  email: nvarchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  designation: nvarchar("designation", { length: 100 }),
  isPrimary: bit("is_primary").default(false),
  createdAt: now(),
});

// ─── ITEMS / INVENTORY ────────────────────────────────────────────────────
export const itemCategories = mssqlTable("item_categories", {
  id: uuidPk(),
  name: nvarchar("name", { length: 100 }).notNull(),
  parentId: uniqueidentifier("parent_id"),
  description: nvarchar("description", { length: 500 }),
  createdAt: now(),
});

export const units = mssqlTable("units", {
  id: uuidPk(),
  name: nvarchar("name", { length: 50 }).notNull(),
  abbreviation: varchar("abbreviation", { length: 10 }).notNull(),
  isActive: bit("is_active").default(true),
  createdAt: now(),
});

export const items = mssqlTable("items", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  sku: varchar("sku", { length: 100 }).unique(),
  hsnCode: varchar("hsn_code", { length: 20 }),
  categoryId: uniqueidentifier("category_id").references(() => itemCategories.id),
  unit: varchar("unit", { length: 20 }).notNull().default("pcs"),
  purchaseRate: decimal("purchase_rate", { precision: 15, scale: 2 }).notNull().default("0"),
  sellingRate: decimal("selling_rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  openingStock: decimal("opening_stock", { precision: 15, scale: 2 }).notNull().default("0"),
  currentStock: decimal("current_stock", { precision: 15, scale: 2 }).notNull().default("0"),
  reorderLevel: decimal("reorder_level", { precision: 15, scale: 2 }).default("10"),
  isActive: bit("is_active").notNull().default(true),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const warehouses = mssqlTable("warehouses", {
  id: uuidPk(),
  warehouseName: nvarchar("warehouse_name", { length: 255 }).notNull(),
  address: nvarchar("address", { length: 500 }),
  isActive: bit("is_active").default(true),
  createdAt: now(),
});

export const warehouseStock = mssqlTable("warehouse_stock", {
  id: uuidPk(),
  warehouseId: uniqueidentifier("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("0"),
  updatedAt: updatedAt(),
});

export const stockMovements = mssqlTable("stock_movements", {
  id: uuidPk(),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  movementType: varchar("movement_type", { length: 30 }).notNull(), // sale|purchase|credit_note|vendor_credit|transfer|adjustment
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull(),
  costPrice: decimal("cost_price", { precision: 15, scale: 2 }).default("0"),
  referenceId: uniqueidentifier("reference_id"),
  referenceType: varchar("reference_type", { length: 50 }),
  notes: nvarchar("notes", { length: 500 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const inventoryAdjustments = mssqlTable("inventory_adjustments", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  reason: nvarchar("reason", { length: 500 }),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  warehouseId: uniqueidentifier("warehouse_id").references(() => warehouses.id),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const inventoryAdjustmentItems = mssqlTable("inventory_adjustment_items", {
  id: uuidPk(),
  adjustmentId: uniqueidentifier("adjustment_id")
    .notNull()
    .references(() => inventoryAdjustments.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  quantityOnHand: decimal("quantity_on_hand", { precision: 15, scale: 2 }).notNull().default("0"),
  adjustedQuantity: decimal("adjusted_quantity", { precision: 15, scale: 2 }).notNull().default("0"),
  difference: decimal("difference", { precision: 15, scale: 2 }).notNull().default("0"),
  costPrice: decimal("cost_price", { precision: 15, scale: 2 }).default("0"),
});

export const stockTransfers = mssqlTable("stock_transfers", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  fromWarehouseId: uniqueidentifier("from_warehouse_id").references(() => warehouses.id),
  toWarehouseId: uniqueidentifier("to_warehouse_id").references(() => warehouses.id),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  notes: nvarchar("notes", { length: 1000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const stockTransferItems = mssqlTable("stock_transfer_items", {
  id: uuidPk(),
  transferId: uniqueidentifier("transfer_id")
    .notNull()
    .references(() => stockTransfers.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("0"),
});

export const priceLists = mssqlTable("price_lists", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  description: nvarchar("description", { length: 500 }),
  isActive: bit("is_active").default(true),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const priceListItems = mssqlTable("price_list_items", {
  id: uuidPk(),
  priceListId: uniqueidentifier("price_list_id")
    .notNull()
    .references(() => priceLists.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  createdAt: now(),
});

// ─── SALES ────────────────────────────────────────────────────────────────
export const quotations = mssqlTable("quotations", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  validUntil: date("valid_until"),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  notes: nvarchar("notes", { length: 2000 }),
  terms: nvarchar("terms", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const quotationItems = mssqlTable("quotation_items", {
  id: uuidPk(),
  quotationId: uniqueidentifier("quotation_id")
    .notNull()
    .references(() => quotations.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const salesOrders = mssqlTable("sales_orders", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  expectedDelivery: date("expected_delivery"),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  quotationId: uniqueidentifier("quotation_id").references(() => quotations.id),
  status: varchar("status", { length: 30 }).notNull().default("confirmed"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const salesOrderItems = mssqlTable("sales_order_items", {
  id: uuidPk(),
  salesOrderId: uniqueidentifier("sales_order_id")
    .notNull()
    .references(() => salesOrders.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const deliveryChallans = mssqlTable("delivery_challans", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  salesOrderId: uniqueidentifier("sales_order_id").references(() => salesOrders.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const deliveryChallanItems = mssqlTable("delivery_challan_items", {
  id: uuidPk(),
  deliveryChallanId: uniqueidentifier("delivery_challan_id")
    .notNull()
    .references(() => deliveryChallans.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const invoices = mssqlTable("invoices", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  dueDate: date("due_date"),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  salesOrderId: uniqueidentifier("sales_order_id").references(() => salesOrders.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  balanceDue: decimal("balance_due", { precision: 15, scale: 2 }).notNull().default("0"),
  irn: varchar("irn", { length: 100 }),
  ewayBill: varchar("eway_bill", { length: 100 }),
  notes: nvarchar("notes", { length: 2000 }),
  terms: nvarchar("terms", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const invoiceItems = mssqlTable("invoice_items", {
  id: uuidPk(),
  invoiceId: uniqueidentifier("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const creditNotes = mssqlTable("credit_notes", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  invoiceId: uniqueidentifier("invoice_id").references(() => invoices.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  reason: nvarchar("reason", { length: 1000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const creditNoteItems = mssqlTable("credit_note_items", {
  id: uuidPk(),
  creditNoteId: uniqueidentifier("credit_note_id")
    .notNull()
    .references(() => creditNotes.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const salesReturns = mssqlTable("sales_returns", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  customerId: uniqueidentifier("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  invoiceId: uniqueidentifier("invoice_id").references(() => invoices.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  reason: nvarchar("reason", { length: 1000 }),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const paymentsReceived = mssqlTable("payments_received", {
  id: uuidPk(),
  paymentNumber: varchar("payment_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  customerId: uniqueidentifier("customer_id").notNull().references(() => customers.id),
  invoiceId: uniqueidentifier("invoice_id").references(() => invoices.id),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMode: varchar("payment_mode", { length: 30 }).notNull().default("cash"),
  referenceNumber: varchar("reference_number", { length: 100 }),
  notes: nvarchar("notes", { length: 1000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const paymentAllocations = mssqlTable("payment_allocations", {
  id: uuidPk(),
  paymentId: uniqueidentifier("payment_id")
    .notNull()
    .references(() => paymentsReceived.id, { onDelete: "cascade" }),
  invoiceId: uniqueidentifier("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  createdAt: now(),
});

export const recurringInvoices = mssqlTable("recurring_invoices", {
  id: uuidPk(),
  customerId: uniqueidentifier("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  frequency: varchar("frequency", { length: 20 }).notNull().default("monthly"),
  startDate: date("start_date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  endDate: date("end_date"),
  nextInvoiceDate: date("next_invoice_date"),
  baseInvoiceId: uniqueidentifier("base_invoice_id").references(() => invoices.id),
  isActive: bit("is_active").default(true),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

// ─── PURCHASE ─────────────────────────────────────────────────────────────
export const purchaseOrders = mssqlTable("purchase_orders", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  expectedDelivery: date("expected_delivery"),
  vendorId: uniqueidentifier("vendor_id").notNull().references(() => vendors.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const purchaseOrderItems = mssqlTable("purchase_order_items", {
  id: uuidPk(),
  purchaseOrderId: uniqueidentifier("purchase_order_id")
    .notNull()
    .references(() => purchaseOrders.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const bills = mssqlTable("bills", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  dueDate: date("due_date"),
  vendorId: uniqueidentifier("vendor_id").notNull().references(() => vendors.id),
  purchaseOrderId: uniqueidentifier("purchase_order_id").references(() => purchaseOrders.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  balanceDue: decimal("balance_due", { precision: 15, scale: 2 }).notNull().default("0"),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const billItems = mssqlTable("bill_items", {
  id: uuidPk(),
  billId: uniqueidentifier("bill_id")
    .notNull()
    .references(() => bills.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const vendorCredits = mssqlTable("vendor_credits", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  vendorId: uniqueidentifier("vendor_id").notNull().references(() => vendors.id),
  billId: uniqueidentifier("bill_id").references(() => bills.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  reason: nvarchar("reason", { length: 1000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const vendorCreditItems = mssqlTable("vendor_credit_items", {
  id: uuidPk(),
  vendorCreditId: uniqueidentifier("vendor_credit_id")
    .notNull()
    .references(() => vendorCredits.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  description: nvarchar("description", { length: 500 }),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxRateId: uniqueidentifier("tax_rate_id").references(() => taxRates.id),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
  sortOrder: int("sort_order").notNull().default(0),
});

export const purchaseReturns = mssqlTable("purchase_returns", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  vendorId: uniqueidentifier("vendor_id")
    .notNull()
    .references(() => vendors.id, { onDelete: "cascade" }),
  billId: uniqueidentifier("bill_id").references(() => bills.id),
  status: varchar("status", { length: 30 }).notNull().default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  reason: nvarchar("reason", { length: 1000 }),
  notes: nvarchar("notes", { length: 2000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

export const paymentsMade = mssqlTable("payments_made", {
  id: uuidPk(),
  paymentNumber: varchar("payment_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  vendorId: uniqueidentifier("vendor_id").notNull().references(() => vendors.id),
  billId: uniqueidentifier("bill_id").references(() => bills.id),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMode: varchar("payment_mode", { length: 30 }).notNull().default("bank_transfer"),
  referenceNumber: varchar("reference_number", { length: 100 }),
  notes: nvarchar("notes", { length: 1000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const recurringBills = mssqlTable("recurring_bills", {
  id: uuidPk(),
  vendorId: uniqueidentifier("vendor_id")
    .notNull()
    .references(() => vendors.id, { onDelete: "cascade" }),
  frequency: varchar("frequency", { length: 20 }).notNull().default("monthly"),
  startDate: date("start_date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  endDate: date("end_date"),
  nextBillDate: date("next_bill_date"),
  baseBillId: uniqueidentifier("base_bill_id").references(() => bills.id),
  isActive: bit("is_active").default(true),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

// ─── EXPENSES ─────────────────────────────────────────────────────────────
export const expenseCategories = mssqlTable("expense_categories", {
  id: uuidPk(),
  name: nvarchar("name", { length: 100 }).notNull(),
  description: nvarchar("description", { length: 500 }),
  isActive: bit("is_active").default(true),
  createdAt: now(),
});

export const expenses = mssqlTable("expenses", {
  id: uuidPk(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  category: nvarchar("category", { length: 100 }).notNull(),
  categoryId: uniqueidentifier("category_id").references(() => expenseCategories.id),
  vendorId: uniqueidentifier("vendor_id").references(() => vendors.id),
  accountId: uniqueidentifier("account_id").references(() => accounts.id),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  paymentMode: varchar("payment_mode", { length: 30 }).default("cash"),
  description: nvarchar("description", { length: 1000 }),
  isRecurring: bit("is_recurring").notNull().default(false),
  recurringFrequency: varchar("recurring_frequency", { length: 20 }),
  receiptUrl: nvarchar("receipt_url", { length: 500 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
  updatedAt: updatedAt(),
});

// ─── ACCOUNTING / JOURNAL ─────────────────────────────────────────────────
export const journalEntries = mssqlTable("journal_entries", {
  id: uuidPk(),
  documentNumber: varchar("document_number", { length: 50 }).notNull().unique(),
  date: date("date").notNull().default(sql`CAST(GETDATE() AS DATE)`),
  journalType: varchar("journal_type", { length: 30 }).notNull().default("manual"),
  referenceId: uniqueidentifier("reference_id"),
  referenceType: varchar("reference_type", { length: 50 }),
  description: nvarchar("description", { length: 1000 }),
  isAuto: bit("is_auto").notNull().default(false),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const journalEntryLines = mssqlTable("journal_entry_lines", {
  id: uuidPk(),
  journalEntryId: uniqueidentifier("journal_entry_id")
    .notNull()
    .references(() => journalEntries.id, { onDelete: "cascade" }),
  accountId: uniqueidentifier("account_id").notNull().references(() => accounts.id),
  debit: decimal("debit", { precision: 15, scale: 2 }).notNull().default("0"),
  credit: decimal("credit", { precision: 15, scale: 2 }).notNull().default("0"),
  description: nvarchar("description", { length: 500 }),
});

// ─── POS ──────────────────────────────────────────────────────────────────
export const posSessions = mssqlTable("pos_sessions", {
  id: uuidPk(),
  openedBy: uniqueidentifier("opened_by").notNull().references(() => users.id),
  openedAt: datetime2("opened_at").notNull().default(sql`GETDATE()`),
  closedAt: datetime2("closed_at"),
  openingBalance: decimal("opening_balance", { precision: 15, scale: 2 }).notNull().default("0"),
  closingBalance: decimal("closing_balance", { precision: 15, scale: 2 }),
  totalSales: decimal("total_sales", { precision: 15, scale: 2 }).default("0"),
  totalCash: decimal("total_cash", { precision: 15, scale: 2 }).default("0"),
  totalUpi: decimal("total_upi", { precision: 15, scale: 2 }).default("0"),
  totalCard: decimal("total_card", { precision: 15, scale: 2 }).default("0"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  notes: nvarchar("notes", { length: 1000 }),
});

export const posOrders = mssqlTable("pos_orders", {
  id: uuidPk(),
  sessionId: uniqueidentifier("session_id").references(() => posSessions.id),
  invoiceId: uniqueidentifier("invoice_id").references(() => invoices.id),
  customerId: uniqueidentifier("customer_id").references(() => customers.id),
  orderNumber: varchar("order_number", { length: 50 }).notNull(),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  discount: decimal("discount", { precision: 15, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 15, scale: 2 }).notNull().default("0"),
  paymentMode: varchar("payment_mode", { length: 30 }).default("cash"),
  status: varchar("status", { length: 20 }).notNull().default("completed"),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const posOrderItems = mssqlTable("pos_order_items", {
  id: uuidPk(),
  posOrderId: uniqueidentifier("pos_order_id")
    .notNull()
    .references(() => posOrders.id, { onDelete: "cascade" }),
  itemId: uniqueidentifier("item_id").notNull().references(() => items.id),
  quantity: decimal("quantity", { precision: 15, scale: 2 }).notNull().default("1"),
  rate: decimal("rate", { precision: 15, scale: 2 }).notNull().default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).notNull().default("0"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull().default("0"),
});

// ─── REPORTS ──────────────────────────────────────────────────────────────
export const reportTemplates = mssqlTable("report_templates", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  reportType: varchar("report_type", { length: 50 }).notNull(), // profit_loss|balance_sheet|trial_balance|gstr1|gstr3b|sales|purchase
  config: nvarchar("config", { length: 4000 }),
  isDefault: bit("is_default").default(false),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const savedReports = mssqlTable("saved_reports", {
  id: uuidPk(),
  templateId: uniqueidentifier("template_id").references(() => reportTemplates.id),
  name: nvarchar("name", { length: 255 }).notNull(),
  periodFrom: date("period_from"),
  periodTo: date("period_to"),
  data: nvarchar("data", { length: 8000 }),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

// ─── AUTOMATION ───────────────────────────────────────────────────────────
export const workflows = mssqlTable("workflows", {
  id: uuidPk(),
  name: nvarchar("name", { length: 255 }).notNull(),
  triggerEvent: varchar("trigger_event", { length: 100 }).notNull(),
  conditions: nvarchar("conditions", { length: 4000 }),
  actions: nvarchar("actions", { length: 4000 }),
  isActive: bit("is_active").default(true),
  createdBy: uniqueidentifier("created_by").references(() => users.id),
  createdAt: now(),
});

export const automationLogs = mssqlTable("automation_logs", {
  id: uuidPk(),
  workflowId: uniqueidentifier("workflow_id").references(() => workflows.id, { onDelete: "cascade" }),
  triggerEvent: varchar("trigger_event", { length: 100 }),
  status: varchar("status", { length: 20 }).notNull().default("success"), // success|failed
  errorMessage: nvarchar("error_message", { length: 2000 }),
  executedAt: datetime2("executed_at").notNull().default(sql`GETDATE()`),
});

// ─── DOCUMENT SEQUENCES ───────────────────────────────────────────────────
export const documentSequences = mssqlTable("document_sequences", {
  id: uuidPk(),
  documentType: varchar("document_type", { length: 50 }).notNull().unique(),
  prefix: varchar("prefix", { length: 20 }).notNull(),
  nextNumber: int("next_number").notNull().default(1),
  padding: int("padding").notNull().default(4),
  financialYear: varchar("financial_year", { length: 10 }),
});

// ─── NOTIFICATIONS & ACTIVITY ─────────────────────────────────────────────
export const notifications = mssqlTable("notifications", {
  id: uuidPk(),
  userId: uniqueidentifier("user_id").notNull().references(() => users.id),
  title: nvarchar("title", { length: 255 }).notNull(),
  message: nvarchar("message", { length: 1000 }),
  type: varchar("type", { length: 30 }).notNull().default("info"),
  isRead: bit("is_read").default(false),
  link: nvarchar("link", { length: 500 }),
  createdAt: now(),
});

export const activityLogs = mssqlTable("activity_logs", {
  id: uuidPk(),
  module: varchar("module", { length: 50 }).notNull(),
  recordId: uniqueidentifier("record_id").notNull(),
  action: varchar("action", { length: 50 }).notNull(),
  details: nvarchar("details", { length: 2000 }),
  userId: uniqueidentifier("user_id").references(() => users.id),
  createdAt: now(),
});

// ─── RELATIONS ────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  userRoles: many(userRoles),
  authSessions: many(authSessions),
  authAuditLogs: many(authAuditLogs),
  passwordResets: many(passwordResets),
  notifications: many(notifications),
}));

export const authSessionsRelations = relations(authSessions, ({ one }) => ({
  user: one(users, { fields: [authSessions.userId], references: [users.id] }),
}));

export const authAuditLogsRelations = relations(authAuditLogs, ({ one }) => ({
  user: one(users, { fields: [authAuditLogs.userId], references: [users.id] }),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  invoices: many(invoices),
  quotations: many(quotations),
  salesOrders: many(salesOrders),
  deliveryChallans: many(deliveryChallans),
  creditNotes: many(creditNotes),
  paymentsReceived: many(paymentsReceived),
  recurringInvoices: many(recurringInvoices),
  salesReturns: many(salesReturns),
  contacts: many(customerContacts),
}));

export const vendorsRelations = relations(vendors, ({ many }) => ({
  bills: many(bills),
  purchaseOrders: many(purchaseOrders),
  vendorCredits: many(vendorCredits),
  paymentsMade: many(paymentsMade),
  recurringBills: many(recurringBills),
  purchaseReturns: many(purchaseReturns),
  contacts: many(vendorContacts),
}));

export const itemsRelations = relations(items, ({ one, many }) => ({
  taxRate: one(taxRates, { fields: [items.taxRateId], references: [taxRates.id] }),
  category: one(itemCategories, { fields: [items.categoryId], references: [itemCategories.id] }),
  stockMovements: many(stockMovements),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  customer: one(customers, { fields: [invoices.customerId], references: [customers.id] }),
  invoiceItems: many(invoiceItems),
  paymentsReceived: many(paymentsReceived),
}));

export const billsRelations = relations(bills, ({ one, many }) => ({
  vendor: one(vendors, { fields: [bills.vendorId], references: [vendors.id] }),
  billItems: many(billItems),
  paymentsMade: many(paymentsMade),
}));

export const journalEntriesRelations = relations(journalEntries, ({ many }) => ({
  lines: many(journalEntryLines),
}));

export const posSesssionsRelations = relations(posSessions, ({ many }) => ({
  posOrders: many(posOrders),
}));

export const posOrdersRelations = relations(posOrders, ({ one, many }) => ({
  session: one(posSessions, { fields: [posOrders.sessionId], references: [posSessions.id] }),
  customer: one(customers, { fields: [posOrders.customerId], references: [customers.id] }),
  items: many(posOrderItems),
}));

export const workflowsRelations = relations(workflows, ({ many }) => ({
  logs: many(automationLogs),
}));

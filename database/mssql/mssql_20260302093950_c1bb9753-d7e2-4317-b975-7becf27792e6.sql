-- SQL Server converted migration (auto-converted from Supabase/PostgreSQL).
-- Removed PostgreSQL-only constructs: RLS policies, plpgsql functions, Supabase auth hooks.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- =============================================
-- BILLFLOW ACCOUNTING SYSTEM - CORE SCHEMA
-- =============================================

-- 1. ROLE SYSTEM




-- 2. PROFILES TABLE
CREATE TABLE dbo.profiles (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  user_id UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  display_name NVARCHAR(MAX),
  email NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 3. USER ROLES TABLE (separate from profiles per security requirements)
CREATE TABLE dbo.user_roles (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  user_id UNIQUEIDENTIFIER REFERENCES dbo.users(id) ON DELETE CASCADE NOT NULL,
  role VARCHAR(50) NOT NULL,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  UNIQUE(user_id, role)
);

-- 4. CHART OF ACCOUNTS
CREATE TABLE dbo.accounts (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  code NVARCHAR(MAX) NOT NULL UNIQUE,
  name NVARCHAR(MAX) NOT NULL,
  account_type NVARCHAR(MAX) NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'income', 'expense')),
  parent_id UNIQUEIDENTIFIER REFERENCES dbo.accounts(id),
  is_system BIT NOT NULL DEFAULT 0,
  balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 5. TAX RATES
CREATE TABLE dbo.tax_rates (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  rate DECIMAL(5,2) NOT NULL,
  tax_type NVARCHAR(MAX) NOT NULL CHECK (tax_type IN ('cgst', 'sgst', 'igst', 'cess', 'composite', 'GST', 'IGST', 'exempt')),
  is_active BIT NOT NULL DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 6. CUSTOMERS
CREATE TABLE dbo.customers (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  email NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  gstin NVARCHAR(MAX),
  pan NVARCHAR(MAX),
  billing_address NVARCHAR(MAX),
  shipping_address NVARCHAR(MAX),
  state NVARCHAR(MAX),
  credit_limit DECIMAL(15,2) DEFAULT 0,
  outstanding_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  is_active BIT NOT NULL DEFAULT 1,
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 7. VENDORS
CREATE TABLE dbo.vendors (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  email NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  gstin NVARCHAR(MAX),
  pan NVARCHAR(MAX),
  address NVARCHAR(MAX),
  state NVARCHAR(MAX),
  outstanding_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  is_active BIT NOT NULL DEFAULT 1,
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 8. ITEMS / INVENTORY
CREATE TABLE dbo.items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  sku NVARCHAR(MAX) UNIQUE,
  hsn_code NVARCHAR(MAX),
  category NVARCHAR(MAX),
  unit NVARCHAR(MAX) NOT NULL DEFAULT 'pcs',
  purchase_rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  selling_rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  opening_stock DECIMAL(15,2) NOT NULL DEFAULT 0,
  current_stock DECIMAL(15,2) NOT NULL DEFAULT 0,
  reorder_level DECIMAL(15,2) DEFAULT 10,
  is_active BIT NOT NULL DEFAULT 1,
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 9. QUOTATIONS
CREATE TABLE dbo.quotations (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  valid_until DATE,
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes NVARCHAR(MAX),
  terms NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.quotation_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  quotation_id UNIQUEIDENTIFIER REFERENCES dbo.quotations(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 10. SALES ORDERS
CREATE TABLE dbo.sales_orders (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  expected_delivery DATE,
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  quotation_id UNIQUEIDENTIFIER REFERENCES dbo.quotations(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'confirmed',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.sales_order_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  sales_order_id UNIQUEIDENTIFIER REFERENCES dbo.sales_orders(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 11. DELIVERY CHALLANS
CREATE TABLE dbo.delivery_challans (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  sales_order_id UNIQUEIDENTIFIER REFERENCES dbo.sales_orders(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.delivery_challan_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  delivery_challan_id UNIQUEIDENTIFIER REFERENCES dbo.delivery_challans(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
);

-- 12. INVOICES
CREATE TABLE dbo.invoices (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  due_date DATE,
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  sales_order_id UNIQUEIDENTIFIER REFERENCES dbo.sales_orders(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  balance_due DECIMAL(15,2) NOT NULL DEFAULT 0,
  irn NVARCHAR(MAX),
  eway_bill NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  terms NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.invoice_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 13. CREDIT NOTES
CREATE TABLE dbo.credit_notes (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  reason NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.credit_note_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  credit_note_id UNIQUEIDENTIFIER REFERENCES dbo.credit_notes(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 14. PURCHASE ORDERS
CREATE TABLE dbo.purchase_orders (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  expected_delivery DATE,
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) NOT NULL,
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.purchase_order_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  purchase_order_id UNIQUEIDENTIFIER REFERENCES dbo.purchase_orders(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 15. BILLS
CREATE TABLE dbo.bills (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  due_date DATE,
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) NOT NULL,
  purchase_order_id UNIQUEIDENTIFIER REFERENCES dbo.purchase_orders(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  balance_due DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.bill_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 16. VENDOR CREDITS
CREATE TABLE dbo.vendor_credits (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) NOT NULL,
  bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id),
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total DECIMAL(15,2) NOT NULL DEFAULT 0,
  reason NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.vendor_credit_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  vendor_credit_id UNIQUEIDENTIFIER REFERENCES dbo.vendor_credits(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  description NVARCHAR(MAX),
  quantity DECIMAL(15,2) NOT NULL DEFAULT 1,
  rate DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UNIQUEIDENTIFIER REFERENCES dbo.tax_rates(id),
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 17. PAYMENTS RECEIVED
CREATE TABLE dbo.payments_received (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  payment_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) NOT NULL,
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id),
  amount DECIMAL(15,2) NOT NULL,
  payment_mode NVARCHAR(MAX) NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'bank_transfer', 'upi', 'cheque', 'card', 'other')),
  reference_number NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 18. PAYMENTS MADE
CREATE TABLE dbo.payments_made (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  payment_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) NOT NULL,
  bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id),
  amount DECIMAL(15,2) NOT NULL,
  payment_mode NVARCHAR(MAX) NOT NULL DEFAULT 'bank_transfer' CHECK (payment_mode IN ('cash', 'bank_transfer', 'upi', 'cheque', 'card', 'other')),
  reference_number NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 19. EXPENSES
CREATE TABLE dbo.expenses (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  category NVARCHAR(MAX) NOT NULL,
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id),
  account_id UNIQUEIDENTIFIER REFERENCES dbo.accounts(id),
  amount DECIMAL(15,2) NOT NULL,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  payment_mode NVARCHAR(MAX) DEFAULT 'cash',
  description NVARCHAR(MAX),
  is_recurring BIT NOT NULL DEFAULT 0,
  recurring_frequency NVARCHAR(MAX) CHECK (recurring_frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 20. JOURNAL ENTRIES
CREATE TABLE dbo.journal_entries (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  VARCHAR(30) VARCHAR(30) NOT NULL DEFAULT 'manual',
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  description NVARCHAR(MAX),
  is_auto BIT NOT NULL DEFAULT 0,
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.journal_entry_lines (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  journal_entry_id UNIQUEIDENTIFIER REFERENCES dbo.journal_entries(id) ON DELETE CASCADE NOT NULL,
  account_id UNIQUEIDENTIFIER REFERENCES dbo.accounts(id) NOT NULL,
  debit DECIMAL(15,2) NOT NULL DEFAULT 0,
  credit DECIMAL(15,2) NOT NULL DEFAULT 0,
  description NVARCHAR(MAX)
);

-- 21. STOCK MOVEMENTS
CREATE TABLE dbo.stock_movements (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) NOT NULL,
  movement_type VARCHAR(30) NOT NULL,
  quantity DECIMAL(15,2) NOT NULL,
  cost_price DECIMAL(15,2) DEFAULT 0,
  reference_id UNIQUEIDENTIFIER,
  reference_type NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 22. DOCUMENT SEQUENCES
CREATE TABLE dbo.document_sequences (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_type NVARCHAR(MAX) NOT NULL UNIQUE,
  prefix NVARCHAR(MAX) NOT NULL,
  next_number INT NOT NULL DEFAULT 1,
  padding INT NOT NULL DEFAULT 4,
  financial_year NVARCHAR(MAX)
);

-- 23. GST SETTINGS
CREATE TABLE dbo.gst_settings (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  gstin NVARCHAR(MAX),
  legal_name NVARCHAR(MAX),
  trade_name NVARCHAR(MAX),
  state NVARCHAR(MAX),
  state_code NVARCHAR(MAX),
  is_composition BIT NOT NULL DEFAULT 0,
  reverse_charge_applicable BIT NOT NULL DEFAULT 0,
  einvoice_enabled BIT NOT NULL DEFAULT 0,
  eway_bill_enabled BIT NOT NULL DEFAULT 0,
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 24. AUDIT TRAIL
CREATE TABLE dbo.audit_trail (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  table_name NVARCHAR(MAX) NOT NULL,
  record_id UNIQUEIDENTIFIER NOT NULL,
  action NVARCHAR(MAX) NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  old_data NVARCHAR(MAX),
  new_data NVARCHAR(MAX),
  user_id UNIQUEIDENTIFIER REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- HELPER FUNCTIONS (SECURITY DEFINER)
-- =============================================






-- Auto-create profile + admin role on signup

  AFTER INSERT ON dbo.users
  FOR EACH ROW EXECUTE FUNCTION dbo.handle_new_user();

-- Updated_at trigger function

-- Apply updated_at triggers

-- Document number generator

-- Stock update function

-- =============================================
-- ENABLE RLS ON ALL TABLES
-- =============================================


-- =============================================
-- RLS POLICIES
-- =============================================

-- Profiles

-- User Roles

-- Accounts (Chart of Accounts)

-- Tax Rates

-- Customers

-- Vendors

-- Items

-- Sales Documents (quotations, sales_orders, delivery_challans, invoices, credit_notes)
-- Quotations


-- Sales Orders


-- Delivery Challans


-- Invoices


-- Credit Notes


-- Purchase Orders


-- Bills


-- Vendor Credits


-- Payments Received

-- Payments Made

-- Expenses

-- Journal Entries (financial - admin/accountant only)


-- Stock Movements

-- Document Sequences

-- GST Settings

-- Audit Trail (read-only for admins)

-- Reload schema cache
NOTIFY pgrst, 'reload schema';


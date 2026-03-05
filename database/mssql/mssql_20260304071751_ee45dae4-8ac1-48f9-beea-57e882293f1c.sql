-- SQL Server converted migration (auto-converted from Supabase/PostgreSQL).
-- Removed PostgreSQL-only constructs: RLS policies, plpgsql functions, Supabase auth hooks.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- =============================================
-- BATCH 1: Organization & Core System Tables
-- =============================================

-- Companies
CREATE TABLE dbo.companies (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  company_name NVARCHAR(MAX) NOT NULL,
  gstin NVARCHAR(MAX),
  pan NVARCHAR(MAX),
  address NVARCHAR(MAX),
  city NVARCHAR(MAX),
  state NVARCHAR(MAX),
  pincode NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  email NVARCHAR(MAX),
  website NVARCHAR(MAX),
  logo_url NVARCHAR(MAX),
  financial_year_start integer DEFAULT 4,
  currency NVARCHAR(MAX) DEFAULT 'INR',
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- Branches
CREATE TABLE dbo.branches (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  company_id UNIQUEIDENTIFIER REFERENCES dbo.companies(id) ON DELETE CASCADE NOT NULL,
  branch_name NVARCHAR(MAX) NOT NULL,
  address NVARCHAR(MAX),
  city NVARCHAR(MAX),
  state NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  is_active BIT DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- Warehouses
CREATE TABLE dbo.warehouses (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  branch_id UNIQUEIDENTIFIER REFERENCES dbo.branches(id) ON DELETE SET NULL,
  warehouse_name NVARCHAR(MAX) NOT NULL,
  address NVARCHAR(MAX),
  is_active BIT DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 2: Contact Details
-- =============================================

CREATE TABLE dbo.customer_contacts (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) ON DELETE CASCADE NOT NULL,
  contact_name NVARCHAR(MAX) NOT NULL,
  email NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  designation NVARCHAR(MAX),
  is_primary BIT DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.vendor_contacts (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) ON DELETE CASCADE NOT NULL,
  contact_name NVARCHAR(MAX) NOT NULL,
  email NVARCHAR(MAX),
  phone NVARCHAR(MAX),
  designation NVARCHAR(MAX),
  is_primary BIT DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 3: Products & Inventory Extensions
-- =============================================

CREATE TABLE dbo.item_categories (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  parent_id UNIQUEIDENTIFIER REFERENCES dbo.item_categories(id) ON DELETE SET NULL,
  description NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.units (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  abbreviation NVARCHAR(MAX) NOT NULL,
  is_active BIT DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.price_lists (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  description NVARCHAR(MAX),
  is_active BIT DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.price_list_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  price_list_id UNIQUEIDENTIFIER REFERENCES dbo.price_lists(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  rate DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.warehouse_stock (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  warehouse_id UNIQUEIDENTIFIER REFERENCES dbo.warehouses(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  quantity DECIMAL(18,2) NOT NULL DEFAULT 0,
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  UNIQUE(warehouse_id, item_id)
);

CREATE TABLE dbo.inventory_adjustments (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL,
  date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  reason NVARCHAR(MAX),
  status NVARCHAR(MAX) NOT NULL DEFAULT 'draft',
  warehouse_id UNIQUEIDENTIFIER REFERENCES dbo.warehouses(id) ON DELETE SET NULL,
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.inventory_adjustment_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  adjustment_id UNIQUEIDENTIFIER REFERENCES dbo.inventory_adjustments(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  quantity_on_hand DECIMAL(18,2) NOT NULL DEFAULT 0,
  adjusted_quantity DECIMAL(18,2) NOT NULL DEFAULT 0,
  difference DECIMAL(18,2) NOT NULL DEFAULT 0,
  cost_price DECIMAL(18,2) DEFAULT 0
);

CREATE TABLE dbo.stock_transfers (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL,
  date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  from_warehouse_id UNIQUEIDENTIFIER REFERENCES dbo.warehouses(id) ON DELETE SET NULL,
  to_warehouse_id UNIQUEIDENTIFIER REFERENCES dbo.warehouses(id) ON DELETE SET NULL,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'draft',
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.stock_transfer_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  transfer_id UNIQUEIDENTIFIER REFERENCES dbo.stock_transfers(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  quantity DECIMAL(18,2) NOT NULL DEFAULT 0
);

-- =============================================
-- BATCH 4: Recurring Documents & Returns
-- =============================================

CREATE TABLE dbo.recurring_invoices (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) ON DELETE CASCADE NOT NULL,
  frequency NVARCHAR(MAX) NOT NULL DEFAULT 'monthly',
  start_date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  end_date date,
  next_invoice_date date,
  base_invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE SET NULL,
  is_active BIT DEFAULT 1,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.recurring_bills (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) ON DELETE CASCADE NOT NULL,
  frequency NVARCHAR(MAX) NOT NULL DEFAULT 'monthly',
  start_date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  end_date date,
  next_bill_date date,
  base_bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id) ON DELETE SET NULL,
  is_active BIT DEFAULT 1,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.payment_allocations (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  payment_id UNIQUEIDENTIFIER REFERENCES dbo.payments_received(id) ON DELETE CASCADE NOT NULL,
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.payment_made_allocations (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  payment_id UNIQUEIDENTIFIER REFERENCES dbo.payments_made(id) ON DELETE CASCADE NOT NULL,
  bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.sales_returns (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL,
  date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) ON DELETE CASCADE NOT NULL,
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE SET NULL,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  reason NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.sales_return_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  sales_return_id UNIQUEIDENTIFIER REFERENCES dbo.sales_returns(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  quantity DECIMAL(18,2) NOT NULL DEFAULT 1,
  rate DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  sort_order integer DEFAULT 0
);

CREATE TABLE dbo.purchase_returns (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  document_number NVARCHAR(MAX) NOT NULL,
  date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  vendor_id UNIQUEIDENTIFIER REFERENCES dbo.vendors(id) ON DELETE CASCADE NOT NULL,
  bill_id UNIQUEIDENTIFIER REFERENCES dbo.bills(id) ON DELETE SET NULL,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'draft',
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  reason NVARCHAR(MAX),
  notes NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.purchase_return_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  purchase_return_id UNIQUEIDENTIFIER REFERENCES dbo.purchase_returns(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  quantity DECIMAL(18,2) NOT NULL DEFAULT 1,
  rate DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  sort_order integer DEFAULT 0
);

-- =============================================
-- BATCH 5: Banking & Accounting Extensions
-- =============================================

CREATE TABLE dbo.account_groups (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  parent_id UNIQUEIDENTIFIER REFERENCES dbo.account_groups(id) ON DELETE SET NULL,
  nature NVARCHAR(MAX) NOT NULL DEFAULT 'debit',
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.bank_accounts (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  account_id UNIQUEIDENTIFIER REFERENCES dbo.accounts(id) ON DELETE SET NULL,
  bank_name NVARCHAR(MAX) NOT NULL,
  account_number NVARCHAR(MAX),
  ifsc_code NVARCHAR(MAX),
  branch_name NVARCHAR(MAX),
  current_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
  is_active BIT DEFAULT 1,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.bank_transactions (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  bank_account_id UNIQUEIDENTIFIER REFERENCES dbo.bank_accounts(id) ON DELETE CASCADE NOT NULL,
  date date NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  type NVARCHAR(MAX) NOT NULL DEFAULT 'debit',
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  description NVARCHAR(MAX),
  reference_number NVARCHAR(MAX),
  is_reconciled BIT DEFAULT 0,
  reconciled_at DATETIME2,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.bank_reconciliation (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  bank_account_id UNIQUEIDENTIFIER REFERENCES dbo.bank_accounts(id) ON DELETE CASCADE NOT NULL,
  statement_date date NOT NULL,
  statement_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
  reconciled_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'in_progress',
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.financial_periods (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_closed BIT DEFAULT 0,
  closed_by UNIQUEIDENTIFIER,
  closed_at DATETIME2,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 6: Tax Extensions
-- =============================================

CREATE TABLE dbo.tax_groups (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  description NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.gst_returns (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  return_type NVARCHAR(MAX) NOT NULL,
  period NVARCHAR(MAX) NOT NULL,
  filing_date date,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'pending',
  data NVARCHAR(MAX),
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.e_invoice_records (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE CASCADE NOT NULL,
  irn NVARCHAR(MAX),
  ack_number NVARCHAR(MAX),
  ack_date DATETIME2,
  signed_invoice NVARCHAR(MAX),
  status NVARCHAR(MAX) NOT NULL DEFAULT 'pending',
  error_message NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.e_way_bills (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE CASCADE NOT NULL,
  eway_bill_number NVARCHAR(MAX),
  valid_from DATETIME2,
  valid_until DATETIME2,
  vehicle_number NVARCHAR(MAX),
  transporter_name NVARCHAR(MAX),
  distance_km DECIMAL(18,2) DEFAULT 0,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'pending',
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 7: POS System
-- =============================================

CREATE TABLE dbo.pos_sessions (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  opened_by UNIQUEIDENTIFIER NOT NULL,
  opened_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  closed_at DATETIME2,
  opening_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
  closing_balance DECIMAL(18,2),
  total_sales DECIMAL(18,2) DEFAULT 0,
  total_cash DECIMAL(18,2) DEFAULT 0,
  total_upi DECIMAL(18,2) DEFAULT 0,
  total_card DECIMAL(18,2) DEFAULT 0,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'open',
  notes NVARCHAR(MAX)
);

CREATE TABLE dbo.pos_orders (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  session_id UNIQUEIDENTIFIER REFERENCES dbo.pos_sessions(id) ON DELETE SET NULL,
  invoice_id UNIQUEIDENTIFIER REFERENCES dbo.invoices(id) ON DELETE SET NULL,
  customer_id UNIQUEIDENTIFIER REFERENCES dbo.customers(id) ON DELETE SET NULL,
  order_number NVARCHAR(MAX) NOT NULL,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  discount DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'completed',
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.pos_order_items (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  order_id UNIQUEIDENTIFIER REFERENCES dbo.pos_orders(id) ON DELETE CASCADE NOT NULL,
  item_id UNIQUEIDENTIFIER REFERENCES dbo.items(id) ON DELETE CASCADE NOT NULL,
  item_name NVARCHAR(MAX) NOT NULL,
  quantity DECIMAL(18,2) NOT NULL DEFAULT 1,
  rate DECIMAL(18,2) NOT NULL DEFAULT 0,
  discount DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0
);

CREATE TABLE dbo.pos_payments (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  order_id UNIQUEIDENTIFIER REFERENCES dbo.pos_orders(id) ON DELETE CASCADE NOT NULL,
  payment_mode NVARCHAR(MAX) NOT NULL DEFAULT 'cash',
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  reference_number NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 8: System & Settings
-- =============================================

CREATE TABLE dbo.system_settings (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  key NVARCHAR(MAX) NOT NULL UNIQUE,
  value NVARCHAR(MAX),
  category NVARCHAR(MAX) NOT NULL DEFAULT 'general',
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.invoice_settings (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  template_id NVARCHAR(MAX) NOT NULL DEFAULT 'modern',
  show_logo BIT DEFAULT 1,
  show_signature BIT DEFAULT 1,
  footer_text NVARCHAR(MAX) DEFAULT 'Thank you for your business!',
  terms_text NVARCHAR(MAX),
  notes_text NVARCHAR(MAX),
  accent_color NVARCHAR(MAX) DEFAULT '#3b82f6',
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.email_settings (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  smtp_host NVARCHAR(MAX),
  smtp_port integer DEFAULT 587,
  smtp_username NVARCHAR(MAX),
  smtp_password NVARCHAR(MAX),
  from_email NVARCHAR(MAX),
  from_name NVARCHAR(MAX),
  is_active BIT DEFAULT 0,
  updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.notifications (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  user_id UNIQUEIDENTIFIER NOT NULL,
  title NVARCHAR(MAX) NOT NULL,
  message NVARCHAR(MAX),
  type NVARCHAR(MAX) NOT NULL DEFAULT 'info',
  is_read BIT DEFAULT 0,
  link NVARCHAR(MAX),
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.email_logs (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  to_email NVARCHAR(MAX) NOT NULL,
  subject NVARCHAR(MAX) NOT NULL,
  body NVARCHAR(MAX),
  status NVARCHAR(MAX) NOT NULL DEFAULT 'sent',
  document_type NVARCHAR(MAX),
  document_id UNIQUEIDENTIFIER,
  sent_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.attachments (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  record_type NVARCHAR(MAX) NOT NULL,
  record_id UNIQUEIDENTIFIER NOT NULL,
  file_name NVARCHAR(MAX) NOT NULL,
  file_url NVARCHAR(MAX) NOT NULL,
  file_size integer,
  mime_type NVARCHAR(MAX),
  uploaded_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.activity_logs (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  module NVARCHAR(MAX) NOT NULL,
  record_id UNIQUEIDENTIFIER NOT NULL,
  action NVARCHAR(MAX) NOT NULL,
  details NVARCHAR(MAX),
  user_id UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- =============================================
-- BATCH 9: Automation
-- =============================================

CREATE TABLE dbo.workflows (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  name NVARCHAR(MAX) NOT NULL,
  trigger_event NVARCHAR(MAX) NOT NULL,
  conditions NVARCHAR(MAX),
  is_active BIT DEFAULT 1,
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.workflow_actions (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  workflow_id UNIQUEIDENTIFIER REFERENCES dbo.workflows(id) ON DELETE CASCADE NOT NULL,
  action_type NVARCHAR(MAX) NOT NULL,
  action_config NVARCHAR(MAX),
  sort_order integer DEFAULT 0
);

CREATE TABLE dbo.workflow_logs (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  workflow_id UNIQUEIDENTIFIER REFERENCES dbo.workflows(id) ON DELETE CASCADE NOT NULL,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'success',
  details NVARCHAR(MAX),
  executed_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.backups (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  file_name NVARCHAR(MAX) NOT NULL,
  file_url NVARCHAR(MAX),
  size_bytes bigint,
  status NVARCHAR(MAX) NOT NULL DEFAULT 'completed',
  created_by UNIQUEIDENTIFIER,
  created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

CREATE TABLE dbo.report_cache (
  id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
  report_type NVARCHAR(MAX) NOT NULL,
  period NVARCHAR(MAX) NOT NULL,
  data NVARCHAR(MAX),
  generated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
  UNIQUE(report_type, period)
);


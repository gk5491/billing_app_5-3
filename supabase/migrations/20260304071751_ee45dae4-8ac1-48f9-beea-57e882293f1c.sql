
-- =============================================
-- BATCH 1: Organization & Core System Tables
-- =============================================

-- Companies
CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  gstin text,
  pan text,
  address text,
  city text,
  state text,
  pincode text,
  phone text,
  email text,
  website text,
  logo_url text,
  financial_year_start integer DEFAULT 4,
  currency text DEFAULT 'INR',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View companies" ON public.companies FOR SELECT USING (has_any_role());
CREATE POLICY "Manage companies" ON public.companies FOR ALL USING (is_admin_or_accountant());

-- Branches
CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  branch_name text NOT NULL,
  address text,
  city text,
  state text,
  phone text,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View branches" ON public.branches FOR SELECT USING (has_any_role());
CREATE POLICY "Manage branches" ON public.branches FOR ALL USING (is_admin_or_accountant());

-- Warehouses
CREATE TABLE IF NOT EXISTS public.warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  warehouse_name text NOT NULL,
  address text,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View warehouses" ON public.warehouses FOR SELECT USING (has_any_role());
CREATE POLICY "Manage warehouses" ON public.warehouses FOR ALL USING (is_admin_or_accountant());

-- =============================================
-- BATCH 2: Contact Details
-- =============================================

CREATE TABLE IF NOT EXISTS public.customer_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  contact_name text NOT NULL,
  email text,
  phone text,
  designation text,
  is_primary boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View customer contacts" ON public.customer_contacts FOR SELECT USING (has_any_role());
CREATE POLICY "Manage customer contacts" ON public.customer_contacts FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Update customer contacts" ON public.customer_contacts FOR UPDATE USING (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Delete customer contacts" ON public.customer_contacts FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.vendor_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL,
  contact_name text NOT NULL,
  email text,
  phone text,
  designation text,
  is_primary boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.vendor_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View vendor contacts" ON public.vendor_contacts FOR SELECT USING (has_any_role());
CREATE POLICY "Manage vendor contacts" ON public.vendor_contacts FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Update vendor contacts" ON public.vendor_contacts FOR UPDATE USING (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Delete vendor contacts" ON public.vendor_contacts FOR DELETE USING (is_admin_or_accountant());

-- =============================================
-- BATCH 3: Products & Inventory Extensions
-- =============================================

CREATE TABLE IF NOT EXISTS public.item_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  parent_id uuid REFERENCES public.item_categories(id) ON DELETE SET NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.item_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View item categories" ON public.item_categories FOR SELECT USING (has_any_role());
CREATE POLICY "Manage item categories" ON public.item_categories FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  abbreviation text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View units" ON public.units FOR SELECT USING (has_any_role());
CREATE POLICY "Manage units" ON public.units FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.price_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.price_lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View price lists" ON public.price_lists FOR SELECT USING (has_any_role());
CREATE POLICY "Manage price lists" ON public.price_lists FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.price_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_list_id uuid REFERENCES public.price_lists(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  rate numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.price_list_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View price list items" ON public.price_list_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage price list items" ON public.price_list_items FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.warehouse_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(warehouse_id, item_id)
);
ALTER TABLE public.warehouse_stock ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View warehouse stock" ON public.warehouse_stock FOR SELECT USING (has_any_role());
CREATE POLICY "Manage warehouse stock" ON public.warehouse_stock FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.inventory_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number text NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  status text NOT NULL DEFAULT 'draft',
  warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE SET NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.inventory_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View inventory adjustments" ON public.inventory_adjustments FOR SELECT USING (has_any_role());
CREATE POLICY "Manage inventory adjustments" ON public.inventory_adjustments FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.inventory_adjustment_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_id uuid REFERENCES public.inventory_adjustments(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  quantity_on_hand numeric NOT NULL DEFAULT 0,
  adjusted_quantity numeric NOT NULL DEFAULT 0,
  difference numeric NOT NULL DEFAULT 0,
  cost_price numeric DEFAULT 0
);
ALTER TABLE public.inventory_adjustment_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View inv adj items" ON public.inventory_adjustment_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage inv adj items" ON public.inventory_adjustment_items FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number text NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  from_warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE SET NULL,
  to_warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft',
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View stock transfers" ON public.stock_transfers FOR SELECT USING (has_any_role());
CREATE POLICY "Manage stock transfers" ON public.stock_transfers FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.stock_transfer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid REFERENCES public.stock_transfers(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL DEFAULT 0
);
ALTER TABLE public.stock_transfer_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View stock transfer items" ON public.stock_transfer_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage stock transfer items" ON public.stock_transfer_items FOR ALL USING (is_admin_or_accountant());

-- =============================================
-- BATCH 4: Recurring Documents & Returns
-- =============================================

CREATE TABLE IF NOT EXISTS public.recurring_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  frequency text NOT NULL DEFAULT 'monthly',
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  next_invoice_date date,
  base_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  subtotal numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.recurring_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View recurring invoices" ON public.recurring_invoices FOR SELECT USING (has_any_role());
CREATE POLICY "Manage recurring invoices" ON public.recurring_invoices FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Update recurring invoices" ON public.recurring_invoices FOR UPDATE USING (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Delete recurring invoices" ON public.recurring_invoices FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL,
  frequency text NOT NULL DEFAULT 'monthly',
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  next_bill_date date,
  base_bill_id uuid REFERENCES public.bills(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  subtotal numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View recurring bills" ON public.recurring_bills FOR SELECT USING (has_any_role());
CREATE POLICY "Manage recurring bills" ON public.recurring_bills FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Update recurring bills" ON public.recurring_bills FOR UPDATE USING (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Delete recurring bills" ON public.recurring_bills FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.payments_received(id) ON DELETE CASCADE NOT NULL,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View payment allocations" ON public.payment_allocations FOR SELECT USING (has_any_role());
CREATE POLICY "Manage payment allocations" ON public.payment_allocations FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.payment_made_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.payments_made(id) ON DELETE CASCADE NOT NULL,
  bill_id uuid REFERENCES public.bills(id) ON DELETE CASCADE NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_made_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View pmt made allocations" ON public.payment_made_allocations FOR SELECT USING (has_any_role());
CREATE POLICY "Manage pmt made allocations" ON public.payment_made_allocations FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.sales_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number text NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft',
  subtotal numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  reason text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sales_returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View sales returns" ON public.sales_returns FOR SELECT USING (has_any_role());
CREATE POLICY "Manage sales returns" ON public.sales_returns FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Update sales returns" ON public.sales_returns FOR UPDATE USING (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Delete sales returns" ON public.sales_returns FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.sales_return_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_return_id uuid REFERENCES public.sales_returns(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  rate numeric NOT NULL DEFAULT 0,
  amount numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  sort_order integer DEFAULT 0
);
ALTER TABLE public.sales_return_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View sales return items" ON public.sales_return_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage sales return items" ON public.sales_return_items FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Update sales return items" ON public.sales_return_items FOR UPDATE USING (is_admin_or_accountant() OR is_sales_user());
CREATE POLICY "Delete sales return items" ON public.sales_return_items FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.purchase_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number text NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL,
  bill_id uuid REFERENCES public.bills(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft',
  subtotal numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  reason text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View purchase returns" ON public.purchase_returns FOR SELECT USING (has_any_role());
CREATE POLICY "Manage purchase returns" ON public.purchase_returns FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Update purchase returns" ON public.purchase_returns FOR UPDATE USING (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Delete purchase returns" ON public.purchase_returns FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.purchase_return_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_return_id uuid REFERENCES public.purchase_returns(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  rate numeric NOT NULL DEFAULT 0,
  amount numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  sort_order integer DEFAULT 0
);
ALTER TABLE public.purchase_return_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View purchase return items" ON public.purchase_return_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage purchase return items" ON public.purchase_return_items FOR INSERT WITH CHECK (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Update purchase return items" ON public.purchase_return_items FOR UPDATE USING (is_admin_or_accountant() OR is_purchase_user());
CREATE POLICY "Delete purchase return items" ON public.purchase_return_items FOR DELETE USING (is_admin_or_accountant());

-- =============================================
-- BATCH 5: Banking & Accounting Extensions
-- =============================================

CREATE TABLE IF NOT EXISTS public.account_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  parent_id uuid REFERENCES public.account_groups(id) ON DELETE SET NULL,
  nature text NOT NULL DEFAULT 'debit',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.account_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View account groups" ON public.account_groups FOR SELECT USING (has_any_role());
CREATE POLICY "Manage account groups" ON public.account_groups FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  bank_name text NOT NULL,
  account_number text,
  ifsc_code text,
  branch_name text,
  current_balance numeric NOT NULL DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View bank accounts" ON public.bank_accounts FOR SELECT USING (has_any_role());
CREATE POLICY "Manage bank accounts" ON public.bank_accounts FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.bank_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id uuid REFERENCES public.bank_accounts(id) ON DELETE CASCADE NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  type text NOT NULL DEFAULT 'debit',
  amount numeric NOT NULL DEFAULT 0,
  description text,
  reference_number text,
  is_reconciled boolean DEFAULT false,
  reconciled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View bank transactions" ON public.bank_transactions FOR SELECT USING (has_any_role());
CREATE POLICY "Manage bank transactions" ON public.bank_transactions FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.bank_reconciliation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id uuid REFERENCES public.bank_accounts(id) ON DELETE CASCADE NOT NULL,
  statement_date date NOT NULL,
  statement_balance numeric NOT NULL DEFAULT 0,
  reconciled_balance numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'in_progress',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bank_reconciliation ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View bank reconciliation" ON public.bank_reconciliation FOR SELECT USING (has_any_role());
CREATE POLICY "Manage bank reconciliation" ON public.bank_reconciliation FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.financial_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_closed boolean DEFAULT false,
  closed_by uuid,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.financial_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View financial periods" ON public.financial_periods FOR SELECT USING (has_any_role());
CREATE POLICY "Manage financial periods" ON public.financial_periods FOR ALL USING (is_admin_or_accountant());

-- =============================================
-- BATCH 6: Tax Extensions
-- =============================================

CREATE TABLE IF NOT EXISTS public.tax_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tax_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View tax groups" ON public.tax_groups FOR SELECT USING (has_any_role());
CREATE POLICY "Manage tax groups" ON public.tax_groups FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.gst_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_type text NOT NULL,
  period text NOT NULL,
  filing_date date,
  status text NOT NULL DEFAULT 'pending',
  data jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gst_returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View gst returns" ON public.gst_returns FOR SELECT USING (has_any_role());
CREATE POLICY "Manage gst returns" ON public.gst_returns FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.e_invoice_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  irn text,
  ack_number text,
  ack_date timestamptz,
  signed_invoice jsonb,
  status text NOT NULL DEFAULT 'pending',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.e_invoice_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View e-invoice records" ON public.e_invoice_records FOR SELECT USING (has_any_role());
CREATE POLICY "Manage e-invoice records" ON public.e_invoice_records FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.e_way_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  eway_bill_number text,
  valid_from timestamptz,
  valid_until timestamptz,
  vehicle_number text,
  transporter_name text,
  distance_km numeric DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.e_way_bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View e-way bills" ON public.e_way_bills FOR SELECT USING (has_any_role());
CREATE POLICY "Manage e-way bills" ON public.e_way_bills FOR ALL USING (is_admin_or_accountant());

-- =============================================
-- BATCH 7: POS System
-- =============================================

CREATE TABLE IF NOT EXISTS public.pos_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_by uuid NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  opening_balance numeric NOT NULL DEFAULT 0,
  closing_balance numeric,
  total_sales numeric DEFAULT 0,
  total_cash numeric DEFAULT 0,
  total_upi numeric DEFAULT 0,
  total_card numeric DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  notes text
);
ALTER TABLE public.pos_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View pos sessions" ON public.pos_sessions FOR SELECT USING (has_any_role());
CREATE POLICY "Manage pos sessions" ON public.pos_sessions FOR INSERT WITH CHECK (has_any_role());
CREATE POLICY "Update pos sessions" ON public.pos_sessions FOR UPDATE USING (has_any_role());

CREATE TABLE IF NOT EXISTS public.pos_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.pos_sessions(id) ON DELETE SET NULL,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  order_number text NOT NULL,
  subtotal numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pos_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View pos orders" ON public.pos_orders FOR SELECT USING (has_any_role());
CREATE POLICY "Manage pos orders" ON public.pos_orders FOR INSERT WITH CHECK (has_any_role());

CREATE TABLE IF NOT EXISTS public.pos_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.pos_orders(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE NOT NULL,
  item_name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  rate numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  amount numeric NOT NULL DEFAULT 0
);
ALTER TABLE public.pos_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View pos order items" ON public.pos_order_items FOR SELECT USING (has_any_role());
CREATE POLICY "Manage pos order items" ON public.pos_order_items FOR INSERT WITH CHECK (has_any_role());

CREATE TABLE IF NOT EXISTS public.pos_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.pos_orders(id) ON DELETE CASCADE NOT NULL,
  payment_mode text NOT NULL DEFAULT 'cash',
  amount numeric NOT NULL DEFAULT 0,
  reference_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pos_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View pos payments" ON public.pos_payments FOR SELECT USING (has_any_role());
CREATE POLICY "Manage pos payments" ON public.pos_payments FOR INSERT WITH CHECK (has_any_role());

-- =============================================
-- BATCH 8: System & Settings
-- =============================================

CREATE TABLE IF NOT EXISTS public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value text,
  category text NOT NULL DEFAULT 'general',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View system settings" ON public.system_settings FOR SELECT USING (has_any_role());
CREATE POLICY "Manage system settings" ON public.system_settings FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.invoice_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id text NOT NULL DEFAULT 'modern',
  show_logo boolean DEFAULT true,
  show_signature boolean DEFAULT true,
  footer_text text DEFAULT 'Thank you for your business!',
  terms_text text,
  notes_text text,
  accent_color text DEFAULT '#3b82f6',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invoice_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View invoice settings" ON public.invoice_settings FOR SELECT USING (has_any_role());
CREATE POLICY "Manage invoice settings" ON public.invoice_settings FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.email_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  smtp_host text,
  smtp_port integer DEFAULT 587,
  smtp_username text,
  smtp_password text,
  from_email text,
  from_name text,
  is_active boolean DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View email settings" ON public.email_settings FOR SELECT USING (is_admin_or_accountant());
CREATE POLICY "Manage email settings" ON public.email_settings FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text,
  type text NOT NULL DEFAULT 'info',
  is_read boolean DEFAULT false,
  link text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Manage own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Insert notifications" ON public.notifications FOR INSERT WITH CHECK (has_any_role());

CREATE TABLE IF NOT EXISTS public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email text NOT NULL,
  subject text NOT NULL,
  body text,
  status text NOT NULL DEFAULT 'sent',
  document_type text,
  document_id uuid,
  sent_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View email logs" ON public.email_logs FOR SELECT USING (is_admin_or_accountant());
CREATE POLICY "Insert email logs" ON public.email_logs FOR INSERT WITH CHECK (has_any_role());

CREATE TABLE IF NOT EXISTS public.attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_type text NOT NULL,
  record_id uuid NOT NULL,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_size integer,
  mime_type text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View attachments" ON public.attachments FOR SELECT USING (has_any_role());
CREATE POLICY "Manage attachments" ON public.attachments FOR INSERT WITH CHECK (has_any_role());
CREATE POLICY "Delete attachments" ON public.attachments FOR DELETE USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL,
  details text,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View activity logs" ON public.activity_logs FOR SELECT USING (has_any_role());
CREATE POLICY "Insert activity logs" ON public.activity_logs FOR INSERT WITH CHECK (has_any_role());

-- =============================================
-- BATCH 9: Automation
-- =============================================

CREATE TABLE IF NOT EXISTS public.workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  trigger_event text NOT NULL,
  conditions jsonb,
  is_active boolean DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View workflows" ON public.workflows FOR SELECT USING (has_any_role());
CREATE POLICY "Manage workflows" ON public.workflows FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.workflow_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid REFERENCES public.workflows(id) ON DELETE CASCADE NOT NULL,
  action_type text NOT NULL,
  action_config jsonb,
  sort_order integer DEFAULT 0
);
ALTER TABLE public.workflow_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View workflow actions" ON public.workflow_actions FOR SELECT USING (has_any_role());
CREATE POLICY "Manage workflow actions" ON public.workflow_actions FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.workflow_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid REFERENCES public.workflows(id) ON DELETE CASCADE NOT NULL,
  status text NOT NULL DEFAULT 'success',
  details text,
  executed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workflow_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View workflow logs" ON public.workflow_logs FOR SELECT USING (has_any_role());
CREATE POLICY "Insert workflow logs" ON public.workflow_logs FOR INSERT WITH CHECK (has_any_role());

CREATE TABLE IF NOT EXISTS public.backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  file_url text,
  size_bytes bigint,
  status text NOT NULL DEFAULT 'completed',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View backups" ON public.backups FOR SELECT USING (is_admin_or_accountant());
CREATE POLICY "Manage backups" ON public.backups FOR ALL USING (is_admin_or_accountant());

CREATE TABLE IF NOT EXISTS public.report_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type text NOT NULL,
  period text NOT NULL,
  data jsonb,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(report_type, period)
);
ALTER TABLE public.report_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View report cache" ON public.report_cache FOR SELECT USING (has_any_role());
CREATE POLICY "Manage report cache" ON public.report_cache FOR ALL USING (is_admin_or_accountant());

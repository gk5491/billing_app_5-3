
-- =============================================
-- BILLFLOW ACCOUNTING SYSTEM - CORE SCHEMA
-- =============================================

-- 1. ROLE SYSTEM
CREATE TYPE public.app_role AS ENUM ('admin', 'accountant', 'sales', 'purchase', 'viewer');

CREATE TYPE public.document_status AS ENUM ('draft', 'sent', 'confirmed', 'converted', 'partial', 'paid', 'overdue', 'cancelled', 'closed');

CREATE TYPE public.stock_movement_type AS ENUM ('sale', 'purchase', 'credit_note', 'vendor_credit', 'transfer', 'adjustment');

CREATE TYPE public.journal_type AS ENUM ('sales', 'purchase', 'payment', 'receipt', 'expense', 'adjustment', 'manual');

-- 2. PROFILES TABLE
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  display_name TEXT,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. USER ROLES TABLE (separate from profiles per security requirements)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

-- 4. CHART OF ACCOUNTS
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'income', 'expense')),
  parent_id UUID REFERENCES public.accounts(id),
  is_system BOOLEAN NOT NULL DEFAULT false,
  balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. TAX RATES
CREATE TABLE public.tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rate NUMERIC(5,2) NOT NULL,
  tax_type TEXT NOT NULL CHECK (tax_type IN ('cgst', 'sgst', 'igst', 'cess', 'composite')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. CUSTOMERS
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  gstin TEXT,
  pan TEXT,
  billing_address TEXT,
  shipping_address TEXT,
  state TEXT,
  credit_limit NUMERIC(15,2) DEFAULT 0,
  outstanding_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. VENDORS
CREATE TABLE public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  gstin TEXT,
  pan TEXT,
  address TEXT,
  state TEXT,
  outstanding_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. ITEMS / INVENTORY
CREATE TABLE public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sku TEXT UNIQUE,
  hsn_code TEXT,
  category TEXT,
  unit TEXT NOT NULL DEFAULT 'pcs',
  purchase_rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  selling_rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  opening_stock NUMERIC(15,2) NOT NULL DEFAULT 0,
  current_stock NUMERIC(15,2) NOT NULL DEFAULT 0,
  reorder_level NUMERIC(15,2) DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. QUOTATIONS
CREATE TABLE public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  terms TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID REFERENCES public.quotations(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 10. SALES ORDERS
CREATE TABLE public.sales_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_delivery DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  quotation_id UUID REFERENCES public.quotations(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'confirmed',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.sales_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id UUID REFERENCES public.sales_orders(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 11. DELIVERY CHALLANS
CREATE TABLE public.delivery_challans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  sales_order_id UUID REFERENCES public.sales_orders(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_challan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_challan_id UUID REFERENCES public.delivery_challans(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
);

-- 12. INVOICES
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  sales_order_id UUID REFERENCES public.sales_orders(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(15,2) NOT NULL DEFAULT 0,
  irn TEXT,
  eway_bill TEXT,
  notes TEXT,
  terms TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 13. CREDIT NOTES
CREATE TABLE public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  invoice_id UUID REFERENCES public.invoices(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.credit_note_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_id UUID REFERENCES public.credit_notes(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 14. PURCHASE ORDERS
CREATE TABLE public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_delivery DATE,
  vendor_id UUID REFERENCES public.vendors(id) NOT NULL,
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID REFERENCES public.purchase_orders(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 15. BILLS
CREATE TABLE public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  vendor_id UUID REFERENCES public.vendors(id) NOT NULL,
  purchase_order_id UUID REFERENCES public.purchase_orders(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.bill_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID REFERENCES public.bills(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 16. VENDOR CREDITS
CREATE TABLE public.vendor_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  vendor_id UUID REFERENCES public.vendors(id) NOT NULL,
  bill_id UUID REFERENCES public.bills(id),
  reference_id UUID,
  reference_type TEXT,
  status document_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  total NUMERIC(15,2) NOT NULL DEFAULT 0,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.vendor_credit_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_credit_id UUID REFERENCES public.vendor_credits(id) ON DELETE CASCADE NOT NULL,
  item_id UUID REFERENCES public.items(id) NOT NULL,
  description TEXT,
  quantity NUMERIC(15,2) NOT NULL DEFAULT 1,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate_id UUID REFERENCES public.tax_rates(id),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

-- 17. PAYMENTS RECEIVED
CREATE TABLE public.payments_received (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  invoice_id UUID REFERENCES public.invoices(id),
  amount NUMERIC(15,2) NOT NULL,
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'bank_transfer', 'upi', 'cheque', 'card', 'other')),
  reference_number TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 18. PAYMENTS MADE
CREATE TABLE public.payments_made (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  vendor_id UUID REFERENCES public.vendors(id) NOT NULL,
  bill_id UUID REFERENCES public.bills(id),
  amount NUMERIC(15,2) NOT NULL,
  payment_mode TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (payment_mode IN ('cash', 'bank_transfer', 'upi', 'cheque', 'card', 'other')),
  reference_number TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 19. EXPENSES
CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL,
  vendor_id UUID REFERENCES public.vendors(id),
  account_id UUID REFERENCES public.accounts(id),
  amount NUMERIC(15,2) NOT NULL,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  payment_mode TEXT DEFAULT 'cash',
  description TEXT,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurring_frequency TEXT CHECK (recurring_frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 20. JOURNAL ENTRIES
CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_number TEXT NOT NULL UNIQUE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  journal_type journal_type NOT NULL DEFAULT 'manual',
  reference_id UUID,
  reference_type TEXT,
  description TEXT,
  is_auto BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.journal_entry_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id UUID REFERENCES public.journal_entries(id) ON DELETE CASCADE NOT NULL,
  account_id UUID REFERENCES public.accounts(id) NOT NULL,
  debit NUMERIC(15,2) NOT NULL DEFAULT 0,
  credit NUMERIC(15,2) NOT NULL DEFAULT 0,
  description TEXT
);

-- 21. STOCK MOVEMENTS
CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.items(id) NOT NULL,
  movement_type stock_movement_type NOT NULL,
  quantity NUMERIC(15,2) NOT NULL,
  cost_price NUMERIC(15,2) DEFAULT 0,
  reference_id UUID,
  reference_type TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 22. DOCUMENT SEQUENCES
CREATE TABLE public.document_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type TEXT NOT NULL UNIQUE,
  prefix TEXT NOT NULL,
  next_number INT NOT NULL DEFAULT 1,
  padding INT NOT NULL DEFAULT 4,
  financial_year TEXT
);

-- 23. GST SETTINGS
CREATE TABLE public.gst_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gstin TEXT,
  legal_name TEXT,
  trade_name TEXT,
  state TEXT,
  state_code TEXT,
  is_composition BOOLEAN NOT NULL DEFAULT false,
  reverse_charge_applicable BOOLEAN NOT NULL DEFAULT false,
  einvoice_enabled BOOLEAN NOT NULL DEFAULT false,
  eway_bill_enabled BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 24. AUDIT TRAIL
CREATE TABLE public.audit_trail (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id UUID NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  old_data JSONB,
  new_data JSONB,
  user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- HELPER FUNCTIONS (SECURITY DEFINER)
-- =============================================

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_accountant()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'accountant')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_sales_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'sales'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_purchase_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'purchase'
  )
$$;

CREATE OR REPLACE FUNCTION public.has_any_role()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
  )
$$;

-- Auto-create profile + admin role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email), NEW.email);
  
  -- First user gets admin role, others get viewer
  IF (SELECT COUNT(*) FROM public.user_roles) = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'viewer');
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_items_updated_at BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_quotations_updated_at BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_sales_orders_updated_at BEFORE UPDATE ON public.sales_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_delivery_challans_updated_at BEFORE UPDATE ON public.delivery_challans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_credit_notes_updated_at BEFORE UPDATE ON public.credit_notes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_bills_updated_at BEFORE UPDATE ON public.bills FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_vendor_credits_updated_at BEFORE UPDATE ON public.vendor_credits FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Document number generator
CREATE OR REPLACE FUNCTION public.generate_document_number(_doc_type TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _prefix TEXT;
  _next INT;
  _padding INT;
  _result TEXT;
BEGIN
  SELECT prefix, next_number, padding INTO _prefix, _next, _padding
  FROM public.document_sequences
  WHERE document_type = _doc_type
  FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document type % not found', _doc_type;
  END IF;
  
  _result := _prefix || LPAD(_next::TEXT, _padding, '0');
  
  UPDATE public.document_sequences SET next_number = _next + 1 WHERE document_type = _doc_type;
  
  RETURN _result;
END;
$$;

-- Stock update function
CREATE OR REPLACE FUNCTION public.update_stock(_item_id UUID, _qty NUMERIC, _movement_type stock_movement_type, _cost NUMERIC DEFAULT 0, _ref_id UUID DEFAULT NULL, _ref_type TEXT DEFAULT NULL, _user_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert movement record
  INSERT INTO public.stock_movements (item_id, movement_type, quantity, cost_price, reference_id, reference_type, created_by)
  VALUES (_item_id, _movement_type, _qty, _cost, _ref_id, _ref_type, _user_id);
  
  -- Update current stock
  IF _movement_type IN ('purchase', 'vendor_credit') THEN
    UPDATE public.items SET current_stock = current_stock + _qty WHERE id = _item_id;
  ELSIF _movement_type IN ('sale', 'credit_note') THEN
    UPDATE public.items SET current_stock = current_stock - _qty WHERE id = _item_id;
  END IF;
END;
$$;

-- =============================================
-- ENABLE RLS ON ALL TABLES
-- =============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_challan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_note_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_credit_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments_received ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments_made ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gst_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_trail ENABLE ROW LEVEL SECURITY;

-- =============================================
-- RLS POLICIES
-- =============================================

-- Profiles
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_admin_or_accountant());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- User Roles
CREATE POLICY "Admin can manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.is_admin_or_accountant());
CREATE POLICY "Users can view own role" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Accounts (Chart of Accounts)
CREATE POLICY "Authenticated users can view accounts" ON public.accounts FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Admin/Accountant can manage accounts" ON public.accounts FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- Tax Rates
CREATE POLICY "Authenticated can view tax rates" ON public.tax_rates FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Admin/Accountant manage tax rates" ON public.tax_rates FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- Customers
CREATE POLICY "View customers" ON public.customers FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Create customers" ON public.customers FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update customers" ON public.customers FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete customers" ON public.customers FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Vendors
CREATE POLICY "View vendors" ON public.vendors FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Create vendors" ON public.vendors FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update vendors" ON public.vendors FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete vendors" ON public.vendors FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Items
CREATE POLICY "View items" ON public.items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage items" ON public.items FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- Sales Documents (quotations, sales_orders, delivery_challans, invoices, credit_notes)
-- Quotations
CREATE POLICY "View quotations" ON public.quotations FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage quotations" ON public.quotations FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update quotations" ON public.quotations FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete quotations" ON public.quotations FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View quotation items" ON public.quotation_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage quotation items" ON public.quotation_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update quotation items" ON public.quotation_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete quotation items" ON public.quotation_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Sales Orders
CREATE POLICY "View sales orders" ON public.sales_orders FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage sales orders" ON public.sales_orders FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update sales orders" ON public.sales_orders FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete sales orders" ON public.sales_orders FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View sales order items" ON public.sales_order_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage sales order items" ON public.sales_order_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update sales order items" ON public.sales_order_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete sales order items" ON public.sales_order_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Delivery Challans
CREATE POLICY "View delivery challans" ON public.delivery_challans FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage delivery challans" ON public.delivery_challans FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update delivery challans" ON public.delivery_challans FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete delivery challans" ON public.delivery_challans FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View delivery challan items" ON public.delivery_challan_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage delivery challan items" ON public.delivery_challan_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update delivery challan items" ON public.delivery_challan_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete delivery challan items" ON public.delivery_challan_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Invoices
CREATE POLICY "View invoices" ON public.invoices FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage invoices" ON public.invoices FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update invoices" ON public.invoices FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete invoices" ON public.invoices FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View invoice items" ON public.invoice_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage invoice items" ON public.invoice_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update invoice items" ON public.invoice_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete invoice items" ON public.invoice_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Credit Notes
CREATE POLICY "View credit notes" ON public.credit_notes FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage credit notes" ON public.credit_notes FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update credit notes" ON public.credit_notes FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete credit notes" ON public.credit_notes FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View credit note items" ON public.credit_note_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage credit note items" ON public.credit_note_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Update credit note items" ON public.credit_note_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete credit note items" ON public.credit_note_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Purchase Orders
CREATE POLICY "View purchase orders" ON public.purchase_orders FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage purchase orders" ON public.purchase_orders FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update purchase orders" ON public.purchase_orders FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete purchase orders" ON public.purchase_orders FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View purchase order items" ON public.purchase_order_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage purchase order items" ON public.purchase_order_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update purchase order items" ON public.purchase_order_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete purchase order items" ON public.purchase_order_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Bills
CREATE POLICY "View bills" ON public.bills FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage bills" ON public.bills FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update bills" ON public.bills FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete bills" ON public.bills FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View bill items" ON public.bill_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage bill items" ON public.bill_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update bill items" ON public.bill_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete bill items" ON public.bill_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Vendor Credits
CREATE POLICY "View vendor credits" ON public.vendor_credits FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage vendor credits" ON public.vendor_credits FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update vendor credits" ON public.vendor_credits FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete vendor credits" ON public.vendor_credits FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View vendor credit items" ON public.vendor_credit_items FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage vendor credit items" ON public.vendor_credit_items FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Update vendor credit items" ON public.vendor_credit_items FOR UPDATE TO authenticated USING (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete vendor credit items" ON public.vendor_credit_items FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Payments Received
CREATE POLICY "View payments received" ON public.payments_received FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage payments received" ON public.payments_received FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user());
CREATE POLICY "Delete payments received" ON public.payments_received FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Payments Made
CREATE POLICY "View payments made" ON public.payments_made FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage payments made" ON public.payments_made FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_purchase_user());
CREATE POLICY "Delete payments made" ON public.payments_made FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Expenses
CREATE POLICY "View expenses" ON public.expenses FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage expenses" ON public.expenses FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user() OR public.is_purchase_user());
CREATE POLICY "Update expenses" ON public.expenses FOR UPDATE TO authenticated USING (public.is_admin_or_accountant());
CREATE POLICY "Delete expenses" ON public.expenses FOR DELETE TO authenticated USING (public.is_admin_or_accountant());

-- Journal Entries (financial - admin/accountant only)
CREATE POLICY "View journal entries" ON public.journal_entries FOR SELECT TO authenticated USING (public.is_admin_or_accountant());
CREATE POLICY "Manage journal entries" ON public.journal_entries FOR ALL TO authenticated USING (public.is_admin_or_accountant());

CREATE POLICY "View journal entry lines" ON public.journal_entry_lines FOR SELECT TO authenticated USING (public.is_admin_or_accountant());
CREATE POLICY "Manage journal entry lines" ON public.journal_entry_lines FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- Stock Movements
CREATE POLICY "View stock movements" ON public.stock_movements FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage stock movements" ON public.stock_movements FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_accountant() OR public.is_sales_user() OR public.is_purchase_user());

-- Document Sequences
CREATE POLICY "View sequences" ON public.document_sequences FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage sequences" ON public.document_sequences FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- GST Settings
CREATE POLICY "View gst settings" ON public.gst_settings FOR SELECT TO authenticated USING (public.has_any_role());
CREATE POLICY "Manage gst settings" ON public.gst_settings FOR ALL TO authenticated USING (public.is_admin_or_accountant());

-- Audit Trail (read-only for admins)
CREATE POLICY "View audit trail" ON public.audit_trail FOR SELECT TO authenticated USING (public.is_admin_or_accountant());
CREATE POLICY "Insert audit trail" ON public.audit_trail FOR INSERT TO authenticated WITH CHECK (true);

-- Reload schema cache
NOTIFY pgrst, 'reload schema';

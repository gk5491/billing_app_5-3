
-- Fix overly permissive audit trail INSERT policy
DROP POLICY "Insert audit trail" ON public.audit_trail;
CREATE POLICY "Insert audit trail" ON public.audit_trail FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

-- Seed document sequences
INSERT INTO public.document_sequences (document_type, prefix, next_number, padding) VALUES
  ('quotation', 'QT-', 1, 4),
  ('sales_order', 'SO-', 1, 4),
  ('delivery_challan', 'DC-', 1, 4),
  ('invoice', 'INV-', 1, 4),
  ('credit_note', 'CN-', 1, 4),
  ('purchase_order', 'PO-', 1, 4),
  ('bill', 'BILL-', 1, 4),
  ('vendor_credit', 'VC-', 1, 4),
  ('payment_received', 'PR-', 1, 4),
  ('payment_made', 'PM-', 1, 4),
  ('journal_entry', 'JE-', 1, 4),
  ('expense', 'EXP-', 1, 4);

-- Seed default chart of accounts
INSERT INTO public.accounts (code, name, account_type, is_system) VALUES
  ('1000', 'Cash', 'asset', true),
  ('1010', 'Bank - Current Account', 'asset', true),
  ('1100', 'Accounts Receivable', 'asset', true),
  ('1200', 'Inventory', 'asset', true),
  ('1300', 'Input Tax Credit (GST)', 'asset', true),
  ('2000', 'Accounts Payable', 'liability', true),
  ('2100', 'GST Payable - CGST', 'liability', true),
  ('2110', 'GST Payable - SGST', 'liability', true),
  ('2120', 'GST Payable - IGST', 'liability', true),
  ('2200', 'TDS Payable', 'liability', true),
  ('3000', 'Capital Account', 'equity', true),
  ('3100', 'Retained Earnings', 'equity', true),
  ('4000', 'Sales Revenue', 'income', true),
  ('4100', 'Other Income', 'income', true),
  ('4200', 'Discount Received', 'income', true),
  ('5000', 'Cost of Goods Sold', 'expense', true),
  ('5100', 'Operating Expenses', 'expense', true),
  ('5200', 'Rent Expense', 'expense', true),
  ('5300', 'Salary Expense', 'expense', true),
  ('5400', 'Utility Expense', 'expense', true),
  ('5500', 'Depreciation', 'expense', true),
  ('5600', 'Purchase Discount', 'expense', true);

-- Seed default tax rates
INSERT INTO public.tax_rates (name, rate, tax_type) VALUES
  ('CGST 2.5%', 2.50, 'cgst'),
  ('SGST 2.5%', 2.50, 'sgst'),
  ('CGST 6%', 6.00, 'cgst'),
  ('SGST 6%', 6.00, 'sgst'),
  ('CGST 9%', 9.00, 'cgst'),
  ('SGST 9%', 9.00, 'sgst'),
  ('CGST 14%', 14.00, 'cgst'),
  ('SGST 14%', 14.00, 'sgst'),
  ('IGST 5%', 5.00, 'igst'),
  ('IGST 12%', 12.00, 'igst'),
  ('IGST 18%', 18.00, 'igst'),
  ('IGST 28%', 28.00, 'igst');

-- Seed default GST settings
INSERT INTO public.gst_settings (gstin, legal_name, trade_name, state, state_code)
VALUES ('', 'Your Company Name', 'Your Company', 'Maharashtra', '27');

NOTIFY pgrst, 'reload schema';

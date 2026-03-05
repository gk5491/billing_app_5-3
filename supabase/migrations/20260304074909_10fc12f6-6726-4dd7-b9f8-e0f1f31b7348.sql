
-- Add GST slab columns to tax_rates
ALTER TABLE public.tax_rates 
  ADD COLUMN IF NOT EXISTS cgst numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- Insert default GST slabs if table is empty
INSERT INTO public.tax_rates (name, rate, tax_type, cgst, sgst, igst, is_default, is_active)
SELECT * FROM (VALUES
  ('GST 0%',  0,  'GST', 0,    0,    0,  false, true),
  ('GST 5%',  5,  'GST', 2.5,  2.5,  5,  false, true),
  ('GST 12%', 12, 'GST', 6,    6,    12, false, true),
  ('GST 18%', 18, 'GST', 9,    9,    18, true,  true),
  ('GST 28%', 28, 'GST', 14,   14,   28, false, true)
) AS v(name, rate, tax_type, cgst, sgst, igst, is_default, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.tax_rates LIMIT 1);

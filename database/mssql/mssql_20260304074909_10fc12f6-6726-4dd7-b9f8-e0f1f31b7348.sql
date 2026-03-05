-- SQL Server converted migration (auto-converted from Supabase/PostgreSQL).
-- Removed PostgreSQL-only constructs: RLS policies, plpgsql functions, Supabase auth hooks.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Add GST slab columns to tax_rates
ALTER TABLE dbo.tax_rates 
  ADD
    cgst DECIMAL(18,2) NOT NULL DEFAULT 0,
    sgst DECIMAL(18,2) NOT NULL DEFAULT 0,
    igst DECIMAL(18,2) NOT NULL DEFAULT 0,
    is_default BIT NOT NULL DEFAULT 0;

-- Insert default GST slabs if table is empty
INSERT INTO dbo.tax_rates (name, rate, tax_type, cgst, sgst, igst, is_default, is_active)
SELECT * FROM (VALUES
  ('GST 0%',  0,  'GST', 0,    0,    0,  0, 1),
  ('GST 5%',  5,  'GST', 2.5,  2.5,  5,  0, 1),
  ('GST 12%', 12, 'GST', 6,    6,    12, 0, 1),
  ('GST 18%', 18, 'GST', 9,    9,    18, 1,  1),
  ('GST 28%', 28, 'GST', 14,   14,   28, 0, 1)
) AS v(name, rate, tax_type, cgst, sgst, igst, is_default, is_active)
WHERE NOT EXISTS (SELECT TOP 1 1 FROM dbo.tax_rates);


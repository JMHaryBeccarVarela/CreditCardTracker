-- ============================================================
-- CREDIT CARD TRACKER — Migración consolidada
-- Idempotente. Aplica los cambios necesarios para que un schema
-- preexistente quede alineado con la app actual.
-- ============================================================

-- 1. Tax único + límite de crédito en credit_cards
ALTER TABLE credit_cards
  ADD COLUMN IF NOT EXISTS tax           NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credit_limit  NUMERIC(12,2);

-- 2. Migrar `taxes` JSONB legacy → primera entrada a la nueva columna `tax`
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'credit_cards' AND column_name = 'taxes'
  ) THEN
    UPDATE credit_cards
      SET tax = COALESCE((taxes->0->>'percent')::numeric, 0)
      WHERE tax = 0 AND jsonb_array_length(COALESCE(taxes, '[]'::jsonb)) > 0;
    ALTER TABLE credit_cards DROP COLUMN taxes;
  END IF;
END $$;

-- 3. Constraint de rango del impuesto (0–100)
DO $$ BEGIN
  ALTER TABLE credit_cards
    ADD CONSTRAINT credit_cards_tax_range CHECK (tax >= 0 AND tax <= 100);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. Relajar close_day / due_day a 1–31 (antes 1–28)
ALTER TABLE credit_cards DROP CONSTRAINT IF EXISTS credit_cards_close_day_check;
ALTER TABLE credit_cards DROP CONSTRAINT IF EXISTS credit_cards_due_day_check;
DO $$ BEGIN
  ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_close_day_check CHECK (close_day BETWEEN 1 AND 31);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_due_day_check CHECK (due_day BETWEEN 1 AND 31);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5. Estrategia de cierre + días de vencimiento (Ualá-style)
ALTER TABLE credit_cards
  ADD COLUMN IF NOT EXISTS close_type     TEXT NOT NULL DEFAULT 'day_of_month',
  ADD COLUMN IF NOT EXISTS due_days_after INT  NOT NULL DEFAULT 8;

DO $$ BEGIN
  ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_close_type_check
    CHECK (close_type IN ('day_of_month','last_business_day','second_to_last_business_day'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_due_days_range
    CHECK (due_days_after BETWEEN 1 AND 30);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6. Limpiar tabla legacy de pagos (si todavía existe)
DROP TABLE IF EXISTS credit_card_payments CASCADE;

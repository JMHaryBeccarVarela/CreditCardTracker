-- ============================================================
-- CREDIT CARD TRACKER — Schema Supabase
-- ============================================================

-- ─── PROFILES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  currency     TEXT NOT NULL DEFAULT 'ARS',
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "profiles_own" ON profiles FOR ALL
    USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─── CREDIT CARDS ─────────────────────────────────────────────
-- tax: porcentaje único de impuesto al sello aplicado sobre la cuota
-- credit_limit: límite total de la tarjeta (NULL = sin límite definido)
CREATE TABLE IF NOT EXISTS credit_cards (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT,
  -- close_type:
  --   'day_of_month'                  → cierre en `close_day` del mes (con ajuste a hábil anterior)
  --   'last_business_day'             → último día hábil del mes
  --   'second_to_last_business_day'   → anteúltimo día hábil del mes
  close_type      TEXT NOT NULL DEFAULT 'day_of_month'
    CHECK (close_type IN ('day_of_month','last_business_day','second_to_last_business_day')),
  close_day       INT  NOT NULL DEFAULT 27 CHECK (close_day BETWEEN 1 AND 31),
  -- due_days_after: cantidad de días corridos después del cierre (default 8, Argentina standard)
  due_days_after  INT  NOT NULL DEFAULT 8  CHECK (due_days_after BETWEEN 1 AND 30),
  -- due_day legacy (deprecated, mantenido por compat; los vencimientos se computan dinámicamente)
  due_day         INT  NOT NULL DEFAULT 9  CHECK (due_day  BETWEEN 1 AND 31),
  color           TEXT NOT NULL DEFAULT '#00FF87',
  tax             NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax >= 0 AND tax <= 100),
  credit_limit    NUMERIC(12,2),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE credit_cards ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "cards_own" ON credit_cards FOR ALL
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── CREDIT EXPENSES (compras en cuotas) ──────────────────────
CREATE TABLE IF NOT EXISTS credit_expenses (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id             UUID NOT NULL REFERENCES credit_cards(id) ON DELETE CASCADE,
  description         TEXT NOT NULL,
  total_amount        DECIMAL(12,2) NOT NULL CHECK (total_amount > 0),
  installments        INTEGER NOT NULL DEFAULT 1 CHECK (installments >= 1),
  monthly_amount      DECIMAL(12,2) NOT NULL,
  category            TEXT NOT NULL DEFAULT 'others',
  date                DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE credit_expenses ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "credit_exp_own" ON credit_expenses FOR ALL
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS idx_credit_exp_card ON credit_expenses(card_id);

-- (los pagos se calculan automáticamente al llegar el día de vencimiento,
--  no se persisten en la base — antes existía la tabla credit_card_payments
--  pero ya no es necesaria con el modelo de auto-pago al vencimiento.)

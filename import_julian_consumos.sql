-- ============================================================
-- Importar consumos de Julian Hary (julianhary04@gmail.com)
-- desde resumen Ualá Crédito · Marzo y Abril 2026
-- Excluye SUBE y EMOVA (transporte público diario).
--
-- IDEMPOTENTE: cada compra se inserta sólo si no existe ya otra
-- con misma (user_id, card_id, description, total_amount,
-- installments, date). Podés correrlo N veces sin duplicar.
-- ============================================================

DO $$
DECLARE
  uid UUID;
  cid UUID;
BEGIN
  -- 1) Buscar al usuario por email
  SELECT id INTO uid FROM auth.users WHERE email = 'julianhary04@gmail.com';
  IF uid IS NULL THEN
    RAISE EXCEPTION 'No se encontró el usuario julianhary04@gmail.com';
  END IF;

  -- 2) Buscar (o crear) la tarjeta Ualá Crédito
  SELECT id INTO cid FROM credit_cards
    WHERE user_id = uid AND name ILIKE '%ual%' LIMIT 1;

  IF cid IS NULL THEN
    INSERT INTO credit_cards
      (user_id, name, description, close_type, close_day, due_days_after, due_day,
       color, tax, credit_limit)
    VALUES
      (uid, 'Ualá Crédito', 'Mastercard',
       'day_of_month',   -- cierra el día 30 fijo del mes (ajuste hábil anterior)
       30,
       8,                -- vencimiento 8 días corridos después del cierre
       8,                -- legacy due_day (compat)
       '#EF4444',
       1.20,
       1468000)
    RETURNING id INTO cid;
  ELSE
    UPDATE credit_cards
       SET close_type     = 'day_of_month',
           close_day      = 30,
           due_days_after = 8,
           due_day        = 8,
           tax            = 1.20,
           credit_limit   = 1468000
     WHERE id = cid;
  END IF;

  -- 3) Insertar compras solo si no existen ya (idempotente).
  --    Compras en cuotas + 1 cuota, todas excluyendo SUBE/EMOVA.
  INSERT INTO credit_expenses
    (user_id, card_id, description, total_amount, installments, monthly_amount, category, date)
  SELECT uid, cid, v.description, v.total_amount, v.installments, v.monthly_amount, v.category, v.date::date
  FROM (VALUES
    -- Cuotas — Marzo período
    ('FISHOP',                     250000.00, 12, 20833.33, 'tech',          '2025-06-14'),
    ('STANLEY',                    136000.00,  9, 15111.11, 'home',          '2025-07-09'),
    ('WALDSA',                     293642.70,  6, 48940.45, 'others',        '2026-01-03'),
    ('TECNOFAST',                  163509.00,  3, 54503.00, 'tech',          '2026-01-03'),
    ('WAYFARER MdP',                89989.98,  3, 29996.66, 'travel',        '2026-01-18'),
    ('AMERICAN SOUTH',              90099.99,  3, 30033.33, 'travel',        '2026-01-18'),
    ('JAZMIN VIERA',                11188.98,  6,  1864.83, 'others',        '2026-02-13'),
    ('MERCADO LIBRE',               30450.96,  6,  5075.16, 'tech',          '2026-02-13'),
    ('COMPUTOOLS',                 255142.02,  3, 85047.34, 'tech',          '2026-04-14'),
    ('TEMATIKA',                    78525.03,  3, 26175.01, 'education',     '2026-04-15'),
    -- 1 cuota — Marzo
    ('Asoc. Farmacia del Pueblo',    6500.00, 1,  6500.00, 'health',         '2026-02-27'),
    ('Giuliano Marti',              26747.50, 1, 26747.50, 'others',         '2026-02-28'),
    ('Nicolas Agusti',              40299.92, 1, 40299.92, 'others',         '2026-02-28'),
    ('Cremolatti',                   7100.00, 1,  7100.00, 'food',           '2026-02-28'),
    ('Open 25',                      2800.00, 1,  2800.00, 'food',           '2026-02-28'),
    ('Graciela Rosan',               5884.45, 1,  5884.45, 'others',         '2026-03-02'),
    ('Disco',                       17827.50, 1, 17827.50, 'food',           '2026-03-22'),
    ('Disco',                       25327.17, 1, 25327.17, 'food',           '2026-03-24'),
    ('PedidosYa (Carrefour)',       21718.25, 1, 21718.25, 'food',           '2026-03-24'),
    ('PedidosYa Extra',              1861.00, 1,  1861.00, 'food',           '2026-03-24'),
    ('Cremolatti',                   7100.00, 1,  7100.00, 'food',           '2026-03-28'),
    ('PedidosYa (Mila)',            13930.00, 1, 13930.00, 'food',           '2026-03-28'),
    ('Borja',                       13300.00, 1, 13300.00, 'others',         '2026-03-29'),
    ('Pasajes CDP',                 73955.00, 1, 73955.00, 'travel',         '2026-03-29'),
    ('Museo del Arte',               8000.00, 1,  8000.00, 'entertainment',  '2026-03-29'),
    ('Gastrobus',                    6000.00, 1,  6000.00, 'food',           '2026-03-30'),
    -- 1 cuota — Abril
    ('PedidosYa (Mark)',            17340.15, 1, 17340.15, 'food',           '2026-04-06'),
    ('PedidosYa (Terc)',            23085.00, 1, 23085.00, 'food',           '2026-04-09'),
    ('Cinemark',                    57750.00, 1, 57750.00, 'entertainment',  '2026-04-11')
  ) AS v(description, total_amount, installments, monthly_amount, category, date)
  WHERE NOT EXISTS (
    SELECT 1 FROM credit_expenses e
     WHERE e.user_id      = uid
       AND e.card_id      = cid
       AND e.description  = v.description
       AND e.total_amount = v.total_amount
       AND e.installments = v.installments
       AND e.date         = v.date::date
  );

  RAISE NOTICE 'Compras importadas (sin duplicar) para usuario % en tarjeta %', uid, cid;
END $$;

-- Verificación rápida (opcional, dejar comentado si no querés ejecutar):
-- SELECT description, total_amount, installments, monthly_amount, category, date
--   FROM credit_expenses
--  WHERE user_id = (SELECT id FROM auth.users WHERE email = 'julianhary04@gmail.com')
--  ORDER BY date DESC;

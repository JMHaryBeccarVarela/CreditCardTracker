-- ============================================================
-- Cleanup: revertir doble ejecución de import_julian_consumos.sql
-- ============================================================
-- ANTES de ejecutar el DELETE, corré primero el SELECT (líneas 17-31)
-- para confirmar qué filas se van a borrar.
-- Después comentá el SELECT y descomentá el DELETE (líneas 35-46).
-- ============================================================

-- ─── PASO 1 · VERIFICAR (corré esto primero) ─────────────────
WITH dups AS (
  SELECT
    id,
    description,
    total_amount,
    installments,
    date,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, card_id, description, total_amount, installments, category, date
      ORDER BY created_at ASC
    ) AS rn
  FROM credit_expenses
  WHERE user_id = (SELECT id FROM auth.users WHERE email = 'julianhary04@gmail.com')
)
SELECT id, description, total_amount, installments, date, created_at
FROM dups
WHERE rn > 1
ORDER BY created_at;

-- Debería devolver 29 filas (la 2ª inserción de cada una).
-- Si te aparecen MUCHAS más, parar y revisar.

-- ─── PASO 2 · BORRAR DUPLICADAS (descomentá después de verificar) ───
-- WITH dups AS (
--   SELECT id, ROW_NUMBER() OVER (
--     PARTITION BY user_id, card_id, description, total_amount, installments, category, date
--     ORDER BY created_at ASC
--   ) AS rn
--   FROM credit_expenses
--   WHERE user_id = (SELECT id FROM auth.users WHERE email = 'julianhary04@gmail.com')
-- )
-- DELETE FROM credit_expenses
-- WHERE id IN (SELECT id FROM dups WHERE rn > 1);

-- Conserva la primera fila de cada grupo (la que se insertó la primera vez).

-- ─── Alternativa más drástica · BORRAR TODAS las compras de Julian ───
-- Útil si todavía no cargaste nada manualmente y querés empezar limpio:
--
-- DELETE FROM credit_expenses
--  WHERE user_id = (SELECT id FROM auth.users WHERE email = 'julianhary04@gmail.com');
--
-- Después podés volver a correr import_julian_consumos.sql (una sola vez).

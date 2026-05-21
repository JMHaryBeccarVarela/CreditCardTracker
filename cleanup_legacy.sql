-- ============================================================
-- CREDIT CARD TRACKER — Limpieza de tablas legacy
-- Elimina las tablas de la app vieja de finanzas que ya no se usan.
-- Ejecutar UNA SOLA VEZ en SQL Editor de Supabase.
-- ============================================================

-- Drops de las tablas legacy (orden: dependencias primero)
DROP TABLE IF EXISTS preset_transactions  CASCADE;
DROP TABLE IF EXISTS custom_categories    CASCADE;
DROP TABLE IF EXISTS savings_goals        CASCADE;
DROP TABLE IF EXISTS transactions         CASCADE;

-- credit_card_payments ya no se usa: el pago se computa al llegar
-- el día de vencimiento (no se persiste).
DROP TABLE IF EXISTS credit_card_payments CASCADE;

-- Verificar que solo quedan las 3 tablas que usa la app
-- SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
-- Debe devolver: credit_cards, credit_expenses, profiles

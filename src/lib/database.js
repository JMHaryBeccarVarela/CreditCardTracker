import { supabase } from './supabase'

// ─── CREDIT CARDS ─────────────────────────────────────────────
const normalizeCard = (c) => ({
  ...c,
  tax: +c.tax || 0,
  credit_limit: c.credit_limit == null ? null : +c.credit_limit,
})

export const getCreditCards = async (userId) => {
  const { data, error } = await supabase.from('credit_cards').select('*')
    .eq('user_id', userId).order('created_at', { ascending: true })
  if (error) throw error
  return (data || []).map(normalizeCard)
}

export const addCreditCard = async (userId, card) => {
  const { data, error } = await supabase.from('credit_cards')
    .insert({ ...card, user_id: userId }).select().single()
  if (error) throw error
  return normalizeCard(data)
}

export const updateCreditCard = async (id, updates) => {
  const { data, error } = await supabase.from('credit_cards')
    .update(updates).eq('id', id).select().single()
  if (error) throw error
  return normalizeCard(data)
}

export const deleteCreditCard = async (id) => {
  const { error } = await supabase.from('credit_cards').delete().eq('id', id)
  if (error) throw error
}

// ─── CREDIT EXPENSES ──────────────────────────────────────────
export const getCreditExpenses = async (userId) => {
  const { data, error } = await supabase.from('credit_expenses').select('*')
    .eq('user_id', userId).order('date', { ascending: false })
  if (error) throw error; return data || []
}

export const addCreditExpense = async (userId, expense) => {
  const { data, error } = await supabase.from('credit_expenses')
    .insert({
      ...expense,
      user_id: userId,
      monthly_amount: +expense.total_amount / +expense.installments,
    })
    .select().single()
  if (error) throw error; return data
}

export const updateCreditExpense = async (id, updates) => {
  const payload = { ...updates }
  if (payload.total_amount != null && payload.installments != null) {
    payload.monthly_amount = +payload.total_amount / +payload.installments
  }
  const { data, error } = await supabase.from('credit_expenses')
    .update(payload).eq('id', id).select().single()
  if (error) throw error; return data
}

export const deleteCreditExpense = async (id) => {
  const { error } = await supabase.from('credit_expenses').delete().eq('id', id)
  if (error) throw error
}

// ─── PROFILE ──────────────────────────────────────────────────
export const getProfile = async (userId) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error && error.code !== 'PGRST116') throw error; return data
}

export const upsertProfile = async (userId, updates) => {
  const { data, error } = await supabase.from('profiles')
    .upsert({ id: userId, ...updates, updated_at: new Date().toISOString() }).select().single()
  if (error) throw error; return data
}

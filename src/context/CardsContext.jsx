import { createContext, useContext, useState, useCallback } from 'react'
import { useAuth } from './AuthContext'
import * as db from '../lib/database'

const Ctx = createContext(null)

export function CardsProvider({ children }) {
  const { user } = useAuth()

  const [creditCards,    setCards]   = useState([])
  const [creditExpenses, setCredits] = useState([])
  const [profile,        setProfile] = useState(null)
  const [loading,        setLoading] = useState(false)

  const loadAll = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const [cards, credits, prof] = await Promise.all([
        db.getCreditCards(user.id),
        db.getCreditExpenses(user.id),
        db.getProfile(user.id),
      ])
      setCards(cards || [])
      setCredits(credits || [])
      setProfile(prof)
    } finally { setLoading(false) }
  }, [user])

  // ── Cards ────────────────────────────────────────────────
  const addCard = useCallback(async card => {
    const r = await db.addCreditCard(user.id, card)
    setCards(p => [...p, r])
    return r
  }, [user])

  const editCard = useCallback(async (id, updates) => {
    const r = await db.updateCreditCard(id, updates)
    setCards(p => p.map(c => c.id === id ? r : c))
    return r
  }, [])

  const delCard = useCallback(async id => {
    await db.deleteCreditCard(id)
    setCards(p => p.filter(c => c.id !== id))
    setCredits(p => p.filter(e => e.card_id !== id))
  }, [])

  // ── Expenses ─────────────────────────────────────────────
  const addCredit = useCallback(async (expense, cardId) => {
    const r = await db.addCreditExpense(user.id, { ...expense, card_id: cardId })
    setCredits(p => [r, ...p])
    return r
  }, [user])

  const editCredit = useCallback(async (id, updates) => {
    const r = await db.updateCreditExpense(id, updates)
    setCredits(p => p.map(e => e.id === id ? r : e))
    return r
  }, [])

  const delCredit = useCallback(async id => {
    await db.deleteCreditExpense(id)
    setCredits(p => p.filter(e => e.id !== id))
  }, [])

  // ── Profile ──────────────────────────────────────────────
  const saveProfile = useCallback(async u => {
    const r = await db.upsertProfile(user.id, u)
    setProfile(r); return r
  }, [user])

  return (
    <Ctx.Provider value={{
      creditCards, creditExpenses, profile, loading,
      loadAll,
      addCard, editCard, delCard,
      addCredit, editCredit, delCredit,
      saveProfile,
    }}>
      {children}
    </Ctx.Provider>
  )
}

export const useCards = () => useContext(Ctx)

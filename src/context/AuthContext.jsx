import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = loading

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  const signUp = (email, password, name) =>
    supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
      .then(({ data, error }) => { if (error) throw error; return data })

  const signIn = (email, password) =>
    supabase.auth.signInWithPassword({ email, password })
      .then(({ data, error }) => { if (error) throw error; return data })

  const signOut = () => supabase.auth.signOut()

  const resetPassword = (email) =>
    supabase.auth.resetPasswordForEmail(email)
      .then(({ error }) => { if (error) throw error })

  return (
    <Ctx.Provider value={{ session, user: session?.user ?? null, loading: session === undefined, signUp, signIn, signOut, resetPassword }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)

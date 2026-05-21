import { createContext, useContext, useState, useCallback, useRef } from 'react'

const Ctx = createContext(null)

/**
 * Toast types: 'success' | 'error' | 'info' | 'warning'
 * Usage: const { toast } = useToast()
 *        toast.success('Gasto registrado')
 *        toast.error('Error al guardar')
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const counter = useRef(0)

  const add = useCallback((message, type = 'success') => {
    const id = ++counter.current
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 3200)
  }, [])

  const remove = useCallback(id => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const toast = {
    success: msg => add(msg, 'success'),
    error:   msg => add(msg, 'error'),
    info:    msg => add(msg, 'info'),
    warning: msg => add(msg, 'warning'),
  }

  const ICONS = { success:'✓', error:'✕', info:'ℹ', warning:'⚠' }
  const COLORS = {
    success: { bg:'var(--success-bg)', border:'rgba(0,255,135,.25)', icon:'var(--success)' },
    error:   { bg:'var(--danger-bg)',  border:'rgba(255,77,96,.25)',  icon:'var(--danger)'  },
    info:    { bg:'var(--info-bg)',    border:'rgba(56,189,248,.25)', icon:'var(--info)'    },
    warning: { bg:'var(--warning-bg)', border:'rgba(255,176,32,.25)', icon:'var(--warning)' },
  }

  return (
    <Ctx.Provider value={{ toast }}>
      {children}

      {/* Toast portal */}
      <div style={{
        position:'fixed', bottom:90, right:20, zIndex:9999,
        display:'flex', flexDirection:'column', gap:8,
        pointerEvents:'none',
      }}>
        {toasts.map(t => {
          const c = COLORS[t.type]
          return (
            <div key={t.id} style={{
              display:'flex', alignItems:'center', gap:10,
              background: c.bg,
              border: `1px solid ${c.border}`,
              borderRadius: 12,
              padding: '12px 16px',
              minWidth: 240, maxWidth: 340,
              boxShadow: '0 8px 32px rgba(0,0,0,.25)',
              pointerEvents: 'auto',
              animation: 'toastIn .22s ease both',
              backdropFilter: 'blur(8px)',
            }}>
              <span style={{
                width:22, height:22, borderRadius:'50%', flexShrink:0,
                background: c.border, color: c.icon,
                display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:11, fontWeight:900,
              }}>{ICONS[t.type]}</span>
              <span style={{ fontSize:13, fontWeight:600, color:'var(--text)', flex:1, lineHeight:1.4 }}>
                {t.message}
              </span>
              <button
                onClick={() => remove(t.id)}
                style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)',
                  fontSize:11, padding:'0 0 0 4px', flexShrink:0, lineHeight:1 }}
              >✕</button>
            </div>
          )
        })}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)

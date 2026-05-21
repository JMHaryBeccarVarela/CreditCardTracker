import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { CardsProvider, useCards } from './context/CardsContext'
import { ToastProvider } from './context/ToastContext'
import { AuthPage } from './pages/AuthPage'
import { Home } from './pages/Home'
import { Credit } from './pages/Credit'
import { ProfilePage } from './pages/ProfilePage'
import './App.css'

/* ── SVG icons ─────────────────────────────────────────── */
const IC = {
  home: <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14"><path d="M3 9.5L10 3l7 6.5V17a1 1 0 01-1 1h-3.5v-5h-5v5H4a1 1 0 01-1-1V9.5z"/></svg>,
  cc:   <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14"><path fillRule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v2H2V5zm0 4h16v6a2 2 0 01-2 2H4a2 2 0 01-2-2V9zm4 2a1 1 0 000 2h1a1 1 0 100-2H6zm4 0a1 1 0 000 2h4a1 1 0 100-2h-4z" clipRule="evenodd"/></svg>,
  prof: <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd"/></svg>,
  logo: <svg viewBox="0 0 20 20" fill="none" stroke="var(--neon)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
          <rect x="2" y="5" width="16" height="11" rx="2"/>
          <path d="M2 9h16"/>
          <path d="M6 13h3"/>
        </svg>,
  sun: (
    <svg viewBox="0 0 20 20" fill="currentColor" width="13" height="13">
      <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd"/>
    </svg>
  ),
  moon: (
    <svg viewBox="0 0 20 20" fill="currentColor" width="13" height="13">
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/>
    </svg>
  ),
}

const TABS = [
  { id:'home',    label:'Inicio',   icon:IC.home, tabIcon:'⌂' },
  { id:'cards',   label:'Tarjetas', icon:IC.cc,   tabIcon:'▣' },
  { id:'profile', label:'Perfil',   icon:IC.prof, tabIcon:'◯' },
]
const PAGE_LABELS = { home:'Inicio', cards:'Tarjetas', profile:'Perfil' }
const APP_NAME = 'Credit Card Tracker'

function ThemePill({ dark, onToggle }) {
  return (
    <button className="theme-toggle-btn" onClick={onToggle} title={dark ? 'Modo día' : 'Modo noche'}>
      <span style={{ display:'flex', alignItems:'center', color:'var(--text-muted)' }}>
        {dark ? IC.moon : IC.sun}
      </span>
      <span>{dark ? 'Noche' : 'Día'}</span>
      <div className={`theme-toggle-pill${dark ? '' : ' on'}`}>
        <div className="theme-toggle-knob"/>
      </div>
    </button>
  )
}

export default function App() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('cct-theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    localStorage.setItem('cct-theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <AuthProvider>
      <CardsProvider>
        <ToastProvider>
          <Inner dark={dark} onToggleTheme={() => setDark(d => !d)} />
        </ToastProvider>
      </CardsProvider>
    </AuthProvider>
  )
}

function Inner({ dark, onToggleTheme }) {
  const { session, loading } = useAuth()
  const { loadAll } = useCards()
  const [tab, setTab] = useState('home')
  const [animKey, setAnimKey] = useState(0)

  useEffect(() => { if (session) loadAll() }, [session])

  const goTo = (id) => {
    if (id === tab) return
    setTab(id); setAnimKey(k => k + 1)
  }

  if (loading) return (
    <div style={{
      display:'flex',alignItems:'center',justifyContent:'center',
      height:'100vh',width:'100%',background:'var(--bg)',
    }}>
      <div style={{
        width:36,height:36,
        border:'3px solid var(--border-l)',
        borderTopColor:'var(--neon)',
        borderRadius:'50%',
        animation:'spin .7s linear infinite',
      }}/>
    </div>
  )

  if (!session) return <AuthPage/>

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-mark">{IC.logo}</div>
          <span className="sidebar-brand">CC TRACKER</span>
        </div>

        <p className="sidebar-section">Navegación</p>

        <nav style={{display:'flex', flexDirection:'column', gap:2}}>
          {TABS.map(t => (
            <button
              key={t.id}
              className={`nav-item${tab===t.id ? ' nav-item-active' : ''}`}
              onClick={() => goTo(t.id)}
            >
              <span className="nav-icon">{t.icon}</span>
              <span className="nav-label">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="theme-toggle">
          <ThemePill dark={dark} onToggle={onToggleTheme}/>
        </div>
      </aside>

      <main className="main-content">
        <MobileHeader dark={dark} onToggleTheme={onToggleTheme} tab={tab}/>

        <div key={animKey} className="page-transition">
          {tab==='home'    && <Home/>}
          {tab==='cards'   && <Credit/>}
          {tab==='profile' && <ProfilePage/>}
        </div>
      </main>

      <nav className="tab-bar">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`tab-btn${tab===t.id ? ' tab-btn-active' : ''}`}
            onClick={() => goTo(t.id)}
          >
            <span className="tab-icon">{t.tabIcon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function MobileHeader({ dark, onToggleTheme, tab }) {
  return (
    <div className="mobile-header">
      <div className="mobile-logo">
        {IC.logo}
        <span style={{fontSize:13,fontWeight:800,color:'var(--text)',letterSpacing:1.5,textTransform:'uppercase'}}>
          CC Tracker
        </span>
      </div>
      <span className="mobile-page-label">{PAGE_LABELS[tab]}</span>
      <button
        className="mobile-theme-btn"
        onClick={onToggleTheme}
        title={dark ? 'Modo día' : 'Modo noche'}
      >
        {dark ? IC.sun : IC.moon}
        <div className={`theme-toggle-pill${dark ? '' : ' on'}`} style={{width:26,height:14}}>
          <div className="theme-toggle-knob" style={{width:10,height:10}}/>
        </div>
      </button>
    </div>
  )
}

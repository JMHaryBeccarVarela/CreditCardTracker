import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useCards } from '../context/CardsContext'
import { Card, Btn, Input, Select } from '../components/UI'

const CURRENCIES = [
  { code:'ARS', label:'Peso Argentino' },
  { code:'USD', label:'Dólar Americano' },
  { code:'EUR', label:'Euro' },
  { code:'BRL', label:'Real Brasileño' },
  { code:'CLP', label:'Peso Chileno' },
  { code:'MXN', label:'Peso Mexicano' },
  { code:'UYU', label:'Peso Uruguayo' },
]

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const { profile, saveProfile, creditCards, creditExpenses } = useCards()

  const [name,     setName]     = useState(profile?.display_name || user?.user_metadata?.full_name || '')
  const [currency, setCurrency] = useState(profile?.currency || 'ARS')
  const [busy,     setBusy]     = useState(false)
  const [saved,    setSaved]    = useState(false)

  const handleSave = async () => {
    setBusy(true)
    try {
      await saveProfile({ display_name: name.trim(), currency })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch(e) { alert(e.message) }
    finally { setBusy(false) }
  }

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('es-AR', { day:'2-digit', month:'long', year:'numeric' })
    : '—'

  return (
    <div className="page fade-up" style={{maxWidth:600}}>
      <h1 className="page-title" style={{marginBottom:24}}>Perfil y Configuración</h1>

      <div className="profile-avatar-wrap">
        <div className="profile-avatar">{(name || user?.email || '?')[0].toUpperCase()}</div>
        <p className="profile-name">{name || 'Usuario'}</p>
        <p className="profile-email">{user?.email}</p>
        <span className="profile-since">Miembro desde {memberSince}</span>
      </div>

      <Card style={{marginBottom:14}}>
        <p className="section-title" style={{marginBottom:16}}>Datos personales</p>
        <div style={{display:'flex', flexDirection:'column', gap:12}}>
          <Input label="Nombre" value={name} onChange={e=>setName(e.target.value)} placeholder="Tu nombre"/>
          <Select label="Moneda" value={currency} onChange={e=>setCurrency(e.target.value)}>
            {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
          </Select>
          <Btn onClick={handleSave} loading={busy} variant={saved ? 'ghost' : 'primary'} style={{marginTop:4}}>
            {saved ? '✓ Guardado' : 'Guardar cambios'}
          </Btn>
        </div>
      </Card>

      <Card style={{marginBottom:14}}>
        <p className="section-title" style={{marginBottom:14}}>Resumen</p>
        {[
          ['Tarjetas',     creditCards.length],
          ['Compras totales', creditExpenses.length],
          ['Cuotas totales', creditExpenses.reduce((s, e) => s + (e.installments || 0), 0)],
        ].map(([l, v]) => (
          <div key={l} className="info-row">
            <span className="info-label">{l}</span>
            <span className="info-val" style={{fontVariant:'tabular-nums'}}>{v}</span>
          </div>
        ))}
      </Card>

      <Card style={{marginBottom:14}}>
        <p className="section-title" style={{marginBottom:14}}>Cuenta</p>
        {[
          ['Email', user?.email],
          ['Estado email', user?.email_confirmed_at ? 'Verificado' : 'Pendiente'],
          ['Moneda', currency],
        ].map(([l, v]) => (
          <div key={l} className="info-row">
            <span className="info-label">{l}</span>
            <span className="info-val" style={l==='Estado email' ? { color: user?.email_confirmed_at ? 'var(--success)' : 'var(--warning)' } : {}}>{v}</span>
          </div>
        ))}
      </Card>

      <Btn variant="danger" onClick={()=>{ if(window.confirm('¿Cerrar sesión?')) signOut() }}>Cerrar sesión</Btn>
      <p style={{textAlign:'center', fontSize:11, color:'var(--text-muted)', marginTop:20}}>Credit Card Tracker v1.0</p>
    </div>
  )
}

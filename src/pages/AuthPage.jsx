import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Btn, Input } from '../components/UI'

const Logo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="var(--neon)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <rect x="2" y="6" width="20" height="14" rx="2"/>
    <path d="M2 11h20"/>
    <path d="M6 16h4"/>
  </svg>
)

export function AuthPage() {
  const [view, setView] = useState('login')
  return (
    view==='login'    ? <Login go={setView}/> :
    view==='register' ? <Register go={setView}/> :
    view==='forgot'   ? <Forgot go={setView}/> :
                        <Verify go={setView}/>
  )
}

function Login({ go }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [pass,  setPass]  = useState('')
  const [err,   setErr]   = useState('')
  const [busy,  setBusy]  = useState(false)

  const submit = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await signIn(email.trim().toLowerCase(), pass) }
    catch(ex) {
      setErr(
        ex.message?.includes('Invalid login')       ? 'Credenciales incorrectas' :
        ex.message?.includes('Email not confirmed') ? 'Confirmá tu email antes de ingresar' :
        ex.message || 'Error al ingresar'
      )
    } finally { setBusy(false) }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-box fade-up">
        <div className="auth-mark"><Logo/></div>
        <h1 className="auth-title">Credit Card Tracker</h1>
        <p className="auth-sub">Seguimiento de tarjetas, cuotas e impuestos.</p>
        <form onSubmit={submit} className="auth-form">
          <Input label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="usuario@email.com" autoComplete="email" required/>
          <Input label="Contraseña" type="password" value={pass} onChange={e=>setPass(e.target.value)} placeholder="••••••••" autoComplete="current-password" required/>
          {err && <p className="auth-err">{err}</p>}
          <Btn loading={busy}>Ingresar</Btn>
        </form>
        <div className="auth-links">
          <button className="link-btn" onClick={()=>go('forgot')}>¿Olvidaste tu contraseña?</button>
          <span className="auth-sep">·</span>
          <button className="link-btn" onClick={()=>go('register')}>Crear cuenta</button>
        </div>
      </div>
    </div>
  )
}

function Register({ go }) {
  const { signUp } = useAuth()
  const [name,  setName]  = useState('')
  const [email, setEmail] = useState('')
  const [pass,  setPass]  = useState('')
  const [conf,  setConf]  = useState('')
  const [errs,  setErrs]  = useState({})
  const [busy,  setBusy]  = useState(false)

  const validate = () => {
    const e = {}
    if (!name.trim())                 e.name  = 'Requerido'
    if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Email inválido'
    if (pass.length < 6)              e.pass  = 'Mínimo 6 caracteres'
    if (pass !== conf)                e.conf  = 'Las contraseñas no coinciden'
    setErrs(e); return !Object.keys(e).length
  }

  const submit = async e => {
    e.preventDefault(); if (!validate()) return; setBusy(true)
    try { await signUp(email.trim().toLowerCase(), pass, name.trim()); go('verify') }
    catch(ex) { setErrs({ form: ex.message?.includes('already registered') ? 'Este email ya tiene cuenta' : ex.message }) }
    finally { setBusy(false) }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-box fade-up">
        <button className="back-btn" onClick={()=>go('login')}>← Volver</button>
        <div className="auth-mark" style={{marginTop:16}}><Logo/></div>
        <h1 className="auth-title" style={{fontSize:20}}>Crear cuenta</h1>
        <p className="auth-sub">Registrate para guardar tus finanzas de forma segura.</p>
        <form onSubmit={submit} className="auth-form">
          <Input label="Nombre" value={name} onChange={e=>setName(e.target.value)} placeholder="Juan García" error={errs.name} autoComplete="name"/>
          <Input label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="usuario@email.com" error={errs.email} autoComplete="email"/>
          <Input label="Contraseña" type="password" value={pass} onChange={e=>setPass(e.target.value)} placeholder="Mínimo 6 caracteres" error={errs.pass}/>
          <Input label="Confirmar contraseña" type="password" value={conf} onChange={e=>setConf(e.target.value)} placeholder="Repetir contraseña" error={errs.conf}/>
          {errs.form && <p className="auth-err">{errs.form}</p>}
          <Btn loading={busy}>Crear cuenta</Btn>
        </form>
        <div className="auth-links">
          <span style={{color:'var(--text-muted)',fontSize:13}}>¿Ya tenés cuenta?</span>
          <button className="link-btn" onClick={()=>go('login')}>Ingresar</button>
        </div>
      </div>
    </div>
  )
}

function Forgot({ go }) {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [done,  setDone]  = useState(false)
  const [err,   setErr]   = useState('')
  const [busy,  setBusy]  = useState(false)

  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try { await resetPassword(email.trim().toLowerCase()); setDone(true) }
    catch(ex) { setErr(ex.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-box fade-up">
        <button className="back-btn" onClick={()=>go('login')}>← Volver</button>
        <h1 className="auth-title" style={{fontSize:20,marginTop:16}}>Recuperar contraseña</h1>
        {done
          ? <p className="auth-sub" style={{marginTop:16}}>Revisá tu bandeja de entrada y hacé click en el link para restablecer tu contraseña.</p>
          : <form onSubmit={submit} className="auth-form" style={{marginTop:20}}>
              <Input label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="usuario@email.com"/>
              {err && <p className="auth-err">{err}</p>}
              <Btn loading={busy}>Enviar link</Btn>
            </form>
        }
      </div>
    </div>
  )
}

function Verify({ go }) {
  return (
    <div className="auth-wrap">
      <div className="auth-box fade-up" style={{alignItems:'center',textAlign:'center',gap:16}}>
        <div style={{fontSize:48}}>✉</div>
        <h1 className="auth-title" style={{fontSize:20}}>Revisá tu email</h1>
        <p className="auth-sub">Enviamos un link de confirmación. Confirmá tu email y después ingresá.</p>
        <Btn onClick={()=>go('login')}>Ir al login</Btn>
      </div>
    </div>
  )
}

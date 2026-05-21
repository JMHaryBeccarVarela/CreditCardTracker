import { createPortal } from 'react-dom'

const MONTHS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

export function Btn({ children, onClick, variant='primary', loading, disabled, style, className }) {
  return (
    <button
      className={['btn',`btn-${variant}`,className].filter(Boolean).join(' ')}
      onClick={onClick} disabled={disabled||loading} style={style}
    >
      {loading ? <span className="spinner"/> : children}
    </button>
  )
}

export function Input({ label, error, type='text', hint, help, ...props }) {
  return (
    <label className="field">
      {label && (
        <span className="field-label-row">
          <span className="field-label">{label}</span>
          {help && <HelpTip text={help}/>}
        </span>
      )}
      <input type={type} className={`field-input${error?' field-input--err':''}`} {...props}/>
      {hint  && <span style={{fontSize:11,color:'var(--text-muted)'}}>{hint}</span>}
      {error && <span className="field-err">{error}</span>}
    </label>
  )
}

export function HelpTip({ text }) {
  return (
    <span className="help-tip" tabIndex={0}>
      <span className="help-tip-icon" aria-hidden="true">?</span>
      <span className="help-tip-content" role="tooltip">{text}</span>
    </span>
  )
}

export function Select({ label, error, children, help, ...props }) {
  return (
    <label className="field">
      {label && (
        <span className="field-label-row">
          <span className="field-label">{label}</span>
          {help && <HelpTip text={help}/>}
        </span>
      )}
      <select className={`field-input field-select${error?' field-input--err':''}`} {...props}>{children}</select>
      {error && <span className="field-err">{error}</span>}
    </label>
  )
}

export function Card({ children, style, className, onClick }) {
  return (
    <div className={['card', className, onClick&&'card-hover'].filter(Boolean).join(' ')} style={style} onClick={onClick}>
      {children}
    </div>
  )
}

export function Progress({ value, color='var(--neon)', height=6 }) {
  const pct = Math.min(Math.max((value||0)*100, 0), 100)
  return (
    <div className="progress-bg" style={{height}}>
      <div className="progress-fill" style={{width:`${pct}%`, background:color, height}}/>
    </div>
  )
}

export function MonthNav({ month, year, onChange, allowFuture = false }) {
  const now    = new Date()
  const isNow  = month===now.getMonth()+1 && year===now.getFullYear()
  const isLast = !allowFuture && isNow          // block future only when allowFuture=false
  const prev   = () => month===1 ? onChange(12, year-1) : onChange(month-1, year)
  const next   = () => { if (isLast) return; month===12 ? onChange(1, year+1) : onChange(month+1, year) }
  return (
    <div className="month-nav">
      <button className="month-arrow" onClick={prev}>‹</button>
      <span className="month-label">{MONTHS[month-1]} {year}</span>
      <button className="month-arrow" onClick={next} style={{opacity: isLast ? .3 : 1}}>›</button>
    </div>
  )
}

export function Spinner() {
  return <div className="spinner-wrap"><div className="spinner"/></div>
}

/** Single skeleton line/block with shimmer animation */
export function Skeleton({ width='100%', height=14, radius=6, style }) {
  return (
    <div style={{
      width, height, borderRadius: radius,
      background: 'linear-gradient(90deg, var(--border) 25%, var(--border-l) 50%, var(--border) 75%)',
      backgroundSize: '200% 100%',
      animation: 'shimmer 1.4s infinite',
      flexShrink: 0,
      ...style,
    }}/>
  )
}

/** Skeleton for a transaction row */
export function TxSkeleton() {
  return (
    <div style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderBottom:'1px solid var(--border)'}}>
      <Skeleton width={38} height={38} radius={10}/>
      <div style={{flex:1,display:'flex',flexDirection:'column',gap:7}}>
        <Skeleton width="55%" height={12}/>
        <Skeleton width="35%" height={10}/>
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:7,alignItems:'flex-end'}}>
        <Skeleton width={70} height={12}/>
        <Skeleton width={18} height={10}/>
      </div>
    </div>
  )
}

/** Skeleton for a KPI metric card */
export function MetricSkeleton() {
  return (
    <div className="metric-card good" style={{gap:10}}>
      <Skeleton width="60%" height={10}/>
      <Skeleton width="40%" height={22}/>
      <Skeleton width="100%" height={3} radius={2}/>
      <Skeleton width="70%" height={10}/>
    </div>
  )
}

/** Skeleton for the balance card */
export function BalanceSkeleton() {
  return (
    <div className="card balance-card">
      <Skeleton width={100} height={11} style={{marginBottom:12}}/>
      <Skeleton width={180} height={36} style={{marginBottom:18}}/>
      <div style={{display:'flex',gap:20}}>
        <Skeleton width={90} height={28}/>
        <Skeleton width={1} height={28}/>
        <Skeleton width={90} height={28}/>
      </div>
    </div>
  )
}

export function Empty({ title, sub }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {sub && <p>{sub}</p>}
    </div>
  )
}

export function Modal({ onClose, title, children, maxWidth=520 }) {
  // Portal a document.body para evitar containing-blocks creados por `transform`
  // de padres animados (sin esto el modal queda posicionado relativo a la página
  // y hay que scrollear para verlo).
  return createPortal(
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal-box" style={{maxWidth}} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}

export function Confirm({ msg, onConfirm, onCancel, confirmLabel='Eliminar', cancelLabel='Cancelar', variant='danger' }) {
  return createPortal(
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onCancel()}>
      <div className="confirm-box" onClick={e => e.stopPropagation()}>
        <div className="confirm-icon" data-variant={variant}>
          {variant === 'danger' ? '⚠' : '?'}
        </div>
        <p className="confirm-msg">{msg}</p>
        <div className="confirm-actions">
          <Btn variant="ghost"  onClick={onCancel}  style={{flex:1}}>{cancelLabel}</Btn>
          <Btn variant={variant} onClick={onConfirm} style={{flex:1}}>{confirmLabel}</Btn>
        </div>
      </div>
    </div>,
    document.body
  )
}

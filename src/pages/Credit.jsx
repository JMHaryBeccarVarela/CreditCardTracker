import { useState, useMemo } from 'react'
import { useCards } from '../context/CardsContext'
import { useToast } from '../context/ToastContext'
import { Card, Btn, Input, Select, Spinner, Empty, Modal, Confirm, MonthNav } from '../components/UI'
import {
  EXPENSE_CATS, getCat, CARD_COLORS, CLOSE_TYPES,
  billingStart, expensesForMonth, creditForMonth, getBillingInfo,
  applyTax, cardUsage, isPeriodAutoPaid, autoPaidPeriods,
} from '../lib/categories'

const MONTHS_ES    = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
const MONTHS_SHORT = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const today        = () => new Date().toISOString().split('T')[0]
const fmt          = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 })
const fmt2         = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 })

const INIT_EXPENSE = { description:'', total:'', installments:'1', category:'others', date:today() }
const INIT_CARD    = {
  name:'', description:'',
  close_type:'day_of_month', close_day:'30',
  due_days_after:'8',
  color:'#6366F1', tax:'', credit_limit:'',
}

const CLOSE_HELP =
  'Cómo se determina el día de cierre cada mes. ' +
  '"Día fijo del mes" usa el número que indiques (si cae sábado/domingo, se corre al día hábil anterior). ' +
  '"Último día hábil" cierra el último lunes-viernes del mes. ' +
  '"Anteúltimo día hábil" cierra un día hábil antes del último.'

const DUE_HELP =
  'Cantidad de días corridos después del cierre. Estándar Argentina: 8 días. ' +
  'Si el vencimiento cae en sábado/domingo, se corre al lunes hábil siguiente.'

/* ── Grupo plegable para consumos en 1 cuota ─────────────── */
function SingleInstallmentGroup({ items, month, onDelete, onEdit, card }) {
  const [open, setOpen] = useState(false)
  const totalBase = items.reduce((s, e) => s + +e.monthly_amount, 0)
  const { total: totalWithTax } = applyTax(totalBase, card.tax)

  return (
    <div className="single-group">
      <button onClick={() => setOpen(o => !o)} className="single-group-head">
        <span className="single-group-icon">◈</span>
        <div style={{flex:1, textAlign:'left'}}>
          <p className="single-group-title">
            Consumos en 1 cuota de {MONTHS_ES[month-1]}
          </p>
          <p className="single-group-meta">
            {items.length} consumo{items.length!==1?'s':''} · Base ${fmt(totalBase)}
            {+card.tax > 0 && ` · c/imp $${fmt(totalWithTax)}`}
          </p>
        </div>
        <span className={`single-group-chev${open ? ' open' : ''}`}>⌄</span>
      </button>

      {open && (
        <div className="single-group-body">
          {items.map(item => {
            const cat = getCat(item.category)
            const { total } = applyTax(+item.monthly_amount, card.tax)
            return (
              <div key={item.id} className="single-group-item">
                <div className="single-group-item-icon" style={{background:cat.color+'22',border:`1px solid ${cat.color}33`}}>
                  {cat.icon}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <p className="single-group-item-desc">{item.description}</p>
                  <p className="single-group-item-meta">
                    {cat.label} · {new Date(item.date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}
                  </p>
                </div>
                <div className="single-group-item-amt">
                  <span className="single-group-item-total">${fmt(total)}</span>
                  {+card.tax > 0 && <span className="single-group-item-base">base ${fmt(+item.monthly_amount)}</span>}
                </div>
                <div className="row-actions">
                  <button className="icon-btn" onClick={() => onEdit(item)} title="Editar">✎</button>
                  <button className="icon-btn" onClick={() => onDelete(item.id)} title="Eliminar">✕</button>
                </div>
              </div>
            )
          })}
          <div className="single-group-subtotal">
            <span>Subtotal 1 cuota</span>
            <span>${fmt(totalWithTax)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Modal de tarjeta (crear / editar) ──────────────────── */
function CardModal({ initial, onSave, onClose }) {
  const [form, setForm] = useState(() => initial
    ? { ...INIT_CARD, ...initial }
    : INIT_CARD)
  const [err,  setErr]  = useState({})
  const [busy, setBusy] = useState(false)

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const save = async () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Requerido'
    if (form.close_type === 'day_of_month') {
      if (!form.close_day || +form.close_day < 1 || +form.close_day > 31) e.close_day = 'Día 1-31'
    }
    if (!form.due_days_after || +form.due_days_after < 1 || +form.due_days_after > 30) e.due_days_after = '1–30 días'
    if (form.tax !== '' && (+form.tax < 0 || +form.tax > 100)) e.tax = 'Entre 0 y 100'
    if (form.credit_limit !== '' && +form.credit_limit < 0)   e.credit_limit = 'No puede ser negativo'
    setErr(e); if (Object.keys(e).length) return
    setBusy(true)
    try {
      const closeDay = form.close_type === 'day_of_month' ? +form.close_day : 30
      await onSave({
        name:           form.name.trim(),
        description:    (form.description || '').trim(),
        close_type:     form.close_type,
        close_day:      closeDay,
        due_days_after: +form.due_days_after,
        // legacy due_day: mantenido por compat de schema, calculado aproximado
        due_day:        ((closeDay + +form.due_days_after - 1) % 31) + 1,
        color:          form.color,
        tax:            form.tax === '' ? 0 : +form.tax,
        credit_limit:   form.credit_limit === '' ? null : +form.credit_limit,
      })
      onClose()
    } catch(ex) { setErr({form: ex.message}) }
    finally { setBusy(false) }
  }

  return (
    <Modal title={initial ? 'Editar tarjeta' : 'Nueva tarjeta'} onClose={onClose}>
      <div className="modal-form">
        <Input label="Nombre" value={form.name} onChange={e=>f('name',e.target.value)}
          placeholder="Ej: Visa Santander" error={err.name}/>
        <Input label="Descripción (opcional)" value={form.description} onChange={e=>f('description',e.target.value)}
          placeholder="Ej: Para gastos del hogar"/>

        <Select label="Estrategia de cierre"
          help={CLOSE_HELP}
          value={form.close_type}
          onChange={e=>f('close_type', e.target.value)}>
          {CLOSE_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>

        <div className="form-grid-2">
          {form.close_type === 'day_of_month' ? (
            <Input label="Día de cierre" type="number" min="1" max="31"
              value={form.close_day} onChange={e=>f('close_day',e.target.value)} error={err.close_day}
              hint="Día del mes (1–31)"/>
          ) : (
            <div className="field readonly-field">
              <span className="field-label">Día de cierre</span>
              <div className="readonly-val">Calculado automáticamente</div>
              <span style={{fontSize:11,color:'var(--text-muted)'}}>
                {form.close_type === 'last_business_day' ? 'Último lun–vie del mes' : 'Anteúltimo lun–vie del mes'}
              </span>
            </div>
          )}
          <Input label="Días al vencimiento"
            help={DUE_HELP}
            type="number" min="1" max="30"
            value={form.due_days_after} onChange={e=>f('due_days_after',e.target.value)} error={err.due_days_after}
            hint="Días corridos después del cierre"/>
        </div>

        <div className="form-grid-2">
          <Input label="Impuesto al sello (%)" type="number" step="0.01" min="0" max="100"
            value={form.tax} onChange={e=>f('tax',e.target.value)} error={err.tax}
            placeholder="0" hint="Se aplica sobre cada cuota"/>
          <Input label="Límite de crédito ($)" type="number" min="0"
            value={form.credit_limit} onChange={e=>f('credit_limit',e.target.value)} error={err.credit_limit}
            placeholder="Opcional" hint="Dejar vacío si no aplica"/>
        </div>

        <div>
          <p className="field-label" style={{marginBottom:10}}>Color identificador</p>
          <div className="color-swatches">
            {CARD_COLORS.map(col => (
              <button key={col} type="button" onClick={() => f('color', col)}
                className={`color-swatch${form.color===col ? ' active' : ''}`}
                style={{background:col, '--swatch':col}}/>
            ))}
          </div>
        </div>

        {err.form && <p className="auth-err">{err.form}</p>}
        <div className="modal-actions">
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn onClick={save} loading={busy}>{initial ? 'Guardar cambios' : 'Crear tarjeta'}</Btn>
        </div>
      </div>
    </Modal>
  )
}

/* ── Barra de uso del límite ─────────────────────────────── */
function LimitBar({ usage, taxPct }) {
  const { used, usedWithTax, limit, available, percent, taxAmount } = usage
  const hasLimit = limit > 0
  const pctNum = hasLimit ? Math.round(percent * 100) : 0
  const barColor = pctNum >= 90 ? 'var(--danger)' : pctNum >= 70 ? 'var(--warning)' : 'var(--neon)'

  return (
    <div className="limit-card">
      <div className="limit-row">
        <div className="limit-col">
          <span className="limit-lbl">Utilizado</span>
          <span className="limit-val limit-used">${fmt(usedWithTax)}</span>
          {taxPct > 0 && used > 0 && (
            <span className="limit-sub">base ${fmt(used)} · impuesto ${fmt(taxAmount)}</span>
          )}
        </div>
        <div className="limit-col limit-col-center">
          <span className="limit-lbl">% del límite</span>
          <span className="limit-val" style={{color: hasLimit ? barColor : 'var(--text-muted)'}}>
            {hasLimit ? `${pctNum}%` : '—'}
          </span>
          {hasLimit && available !== null && (
            <span className="limit-sub">disponible ${fmt(available)}</span>
          )}
        </div>
        <div className="limit-col limit-col-right">
          <span className="limit-lbl">Límite</span>
          <span className="limit-val">{hasLimit ? `$${fmt(limit)}` : '—'}</span>
          {!hasLimit && <span className="limit-sub">sin definir</span>}
        </div>
      </div>
      <div className="limit-track">
        <div className="limit-fill" style={{
          width: hasLimit ? `${Math.max(2, pctNum)}%` : '0%',
          background: barColor,
        }}/>
      </div>
    </div>
  )
}

/* ── Panel principal de una tarjeta ──────────────────────── */
function CardPanel({ card, cardExpenses, onEditExpense }) {
  const { delCredit } = useCards()
  const now = new Date()

  const [viewMonth, setViewMonth] = useState(now.getMonth()+1)
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [confirm,   setConfirm]   = useState(null)

  const billing = getBillingInfo(card, now)
  const taxPct  = +card.tax || 0

  const accumBase = useMemo(() =>
    creditForMonth(cardExpenses, billing.accumMonth, billing.accumYear, card),
    [cardExpenses, billing.accumMonth, billing.accumYear, card]
  )
  const prevPaid    = isPeriodAutoPaid(card, billing.prevBillingMonth, billing.prevBillingYear, now)
  const prevBase    = useMemo(() =>
    creditForMonth(cardExpenses, billing.prevBillingMonth, billing.prevBillingYear, card),
    [cardExpenses, billing.prevBillingMonth, billing.prevBillingYear, card]
  )
  const showOverdue = billing.isOverdue && !prevPaid && prevBase > 0

  const payMonth = showOverdue ? billing.prevBillingMonth : billing.billingMonth
  const payYear  = showOverdue ? billing.prevBillingYear  : billing.billingYear
  const payBase  = showOverdue ? prevBase : accumBase
  const payCalc  = applyTax(payBase, card.tax)
  const isPaid   = isPeriodAutoPaid(card, payMonth, payYear, now)

  const activeExpenses = useMemo(() =>
    expensesForMonth(cardExpenses, viewMonth, viewYear, card),
    [cardExpenses, viewMonth, viewYear, card]
  )
  const viewBase = useMemo(() =>
    creditForMonth(cardExpenses, viewMonth, viewYear, card),
    [cardExpenses, viewMonth, viewYear, card]
  )
  const viewCalc = applyTax(viewBase, card.tax)
  const accumCalc = applyTax(accumBase, card.tax)

  const usage = useMemo(
    () => cardUsage(card, cardExpenses, now),
    [card, cardExpenses]
  )

  return (
    <>
      <LimitBar usage={usage} taxPct={taxPct}/>

      {showOverdue && (
        <div className="overdue-alert">
          <span style={{fontSize:20}}>⚠</span>
          <div>
            <p className="overdue-title">
              Vencimiento vencido hace {billing.daysOverdue} día{billing.daysOverdue!==1?'s':''}
            </p>
            <p className="overdue-sub">
              El período {MONTHS_ES[billing.prevBillingMonth-1]} {billing.prevBillingYear} venció el día {billing.prevDueDay} de {billing.prevDueMonthName} {billing.prevDueYear}.
            </p>
          </div>
        </div>
      )}

      <div className="billing-banner">
        <div className="billing-item">
          <span className="billing-lbl">Próximo cierre</span>
          <span className="billing-day">{billing.closeDay}</span>
          <span className="billing-month">{billing.closeMonthName} {billing.closeYear}</span>
          <span className="billing-badge" style={{
            background: billing.daysToClose<=5?'var(--danger-bg)':'var(--warning-bg)',
            color:      billing.daysToClose<=5?'var(--danger)':'var(--warning)',
            border:`1px solid ${billing.daysToClose<=5?'rgba(255,77,96,.25)':'rgba(255,176,32,.25)'}`,
          }}>
            {billing.daysToClose===0?'Hoy cierra':`${billing.daysToClose}d para cierre`}
          </span>
        </div>

        <div className="billing-item">
          <span className="billing-lbl">Vencimiento</span>
          <span className="billing-day" style={{color: showOverdue?'var(--danger)':undefined}}>
            {billing.dueDay}
          </span>
          <span className="billing-month" style={{color: showOverdue?'var(--danger)':undefined}}>
            {billing.dueMonthName} {billing.dueYear}
          </span>
          <span className="billing-badge" style={{
            background: showOverdue?'var(--danger-bg)':'var(--info-bg)',
            color:      showOverdue?'var(--danger)':'var(--info)',
            border:`1px solid ${showOverdue?'rgba(255,77,96,.25)':'rgba(56,189,248,.2)'}`,
          }}>
            {showOverdue ? `Vencido (${billing.daysOverdue}d)` : `${billing.daysToDue}d para vencer`}
          </span>
        </div>

        <div className="billing-item">
          <span className="billing-lbl">Total a pagar</span>
          <span className="billing-total" style={{
            color: isPaid ? 'var(--success)' : showOverdue ? 'var(--danger)' : payCalc.total > 0 ? 'var(--warning)' : 'var(--text-muted)',
            textDecoration: isPaid ? 'line-through' : 'none',
            opacity: isPaid ? .5 : 1,
          }}>
            ${fmt(payCalc.total)}
          </span>
          {taxPct > 0 && payBase > 0 && (
            <span className="billing-tax-detail">
              base ${fmt(payCalc.base)} + sello ${fmt(payCalc.taxAmount)} ({taxPct.toFixed(2)}%)
            </span>
          )}
          <span className="billing-month" style={{
            color: isPaid?'var(--success)': showOverdue?'var(--danger)':'var(--warning)', opacity:.8
          }}>
            {MONTHS_ES[payMonth-1]} {payYear}
          </span>

          {isPaid && (
            <span className="billing-badge" style={{background:'var(--success-bg)',color:'var(--success)',border:'1px solid color-mix(in srgb, var(--success) 25%, transparent)',marginTop:4}}>
              ✓ Pagado
            </span>
          )}
          {!isPaid && payBase === 0 && (
            <span className="billing-badge" style={{background:'var(--card)',color:'var(--text-muted)',border:'1px solid var(--border)',marginTop:4}}>
              Sin cuotas
            </span>
          )}
          {!isPaid && payBase > 0 && (
            <span className="billing-badge" style={{
              background:'var(--info-bg)', color:'var(--info)',
              border:'1px solid color-mix(in srgb, var(--info) 22%, transparent)', marginTop:4,
            }}>
              {billing.daysToDue===0 ? 'Se cobra hoy' : `Se cobra en ${billing.daysToDue}d`}
            </span>
          )}
        </div>
      </div>

      {accumBase > 0 && !showOverdue && payMonth !== billing.accumMonth && (
        <div className="accum-row">
          <span>Acumulando para cierre {billing.closeDay}/{billing.closeMonthName}</span>
          <span>${fmt(accumCalc.total)}</span>
        </div>
      )}

      <div className="credit-month-selector">
        <div>
          <p className="cms-lbl">Ver cuotas del mes</p>
          <p className="cms-sub">{activeExpenses.length} consumo{activeExpenses.length!==1?'s':''} activo{activeExpenses.length!==1?'s':''}</p>
        </div>
        <MonthNav month={viewMonth} year={viewYear} onChange={(m,y)=>{setViewMonth(m);setViewYear(y)}} allowFuture/>
        <div className="credit-month-total">
          <p className="lbl">Total del mes{taxPct>0?' (c/imp)':''}</p>
          <p className="val">${fmt(viewCalc.total)}</p>
        </div>
      </div>

      {activeExpenses.length === 0 ? (
        cardExpenses.length === 0
          ? <Empty title="Sin compras registradas" sub="Registrá consumos en cuotas para ver el impacto mensual"/>
          : <Empty title="Sin cuotas en este mes" sub="No hay cuotas activas para el mes seleccionado"/>
      ) : (() => {
        const single = activeExpenses.filter(e => e.installments === 1)
        const multi  = activeExpenses.filter(e => e.installments >  1)
        return (
          <div className="credit-list">
            {multi.map(item => {
              const cat       = getCat(item.category)
              const pct       = item._installNum / item.installments
              const remaining = item.installments - item._installNum
              const start     = billingStart(item.date, card)
              const calc      = applyTax(+item.monthly_amount, card.tax)
              return (
                <Card key={item.id} className="credit-card">
                  <div className="credit-head">
                    <div className="credit-icon" style={{background:cat.color+'22',border:`1px solid ${cat.color}44`}}>
                      <span style={{fontSize:19}}>{cat.icon}</span>
                    </div>
                    <div style={{flex:1, minWidth:0}}>
                      <p className="credit-desc">{item.description}</p>
                      <p className="credit-meta">
                        {cat.label} · Compra: {new Date(item.date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}
                        {' · '}Inicia: {MONTHS_SHORT[start.month-1]} {start.year}
                      </p>
                    </div>
                    {remaining===0 && <span className="badge badge-success" style={{marginRight:8}}>Última cuota</span>}
                    {remaining<=2 && remaining>0 && <span className="badge badge-warning" style={{marginRight:8}}>{remaining+1} restantes</span>}
                    <div className="row-actions">
                      <button className="icon-btn" onClick={()=>onEditExpense(item)} title="Editar">✎</button>
                      <button className="icon-btn" onClick={()=>setConfirm(item.id)} title="Eliminar">✕</button>
                    </div>
                  </div>
                  <div className="credit-amounts">
                    <div className="ca-item">
                      <span className="ca-label">Cuota {item._installNum}/{item.installments}{taxPct>0?' c/imp':''}</span>
                      <span className="ca-val" style={{color:'var(--warning)'}}>${fmt(calc.total)}</span>
                    </div>
                    <div className="ca-item">
                      <span className="ca-label">Base cuota</span>
                      <span className="ca-val">${fmt(+item.monthly_amount)}</span>
                    </div>
                    <div className="ca-item">
                      <span className="ca-label">Total compra</span>
                      <span className="ca-val">${fmt(+item.total_amount)}</span>
                    </div>
                    <div className="ca-item">
                      <span className="ca-label">Saldo restante</span>
                      <span className="ca-val" style={{color:remaining===0?'var(--success)':'var(--danger)'}}>
                        ${fmt(remaining * +item.monthly_amount)}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="credit-progress-head">
                      <span>Progreso</span>
                      <span>{Math.round(pct*100)}%</span>
                    </div>
                    <div className="progress-bg" style={{height:5}}>
                      <div className="progress-fill" style={{width:`${pct*100}%`,background:'var(--warning)',height:5}}/>
                    </div>
                  </div>
                </Card>
              )
            })}
            {single.length > 0 && (
              <SingleInstallmentGroup
                items={single} month={viewMonth}
                onDelete={id => setConfirm(id)}
                onEdit={onEditExpense}
                card={card}
              />
            )}
          </div>
        )
      })()}

      <RecentMovements
        card={card}
        cardExpenses={cardExpenses}
        onDelete={id => setConfirm(id)}
        onEdit={onEditExpense}
      />

      <PaymentHistory card={card} cardExpenses={cardExpenses}/>

      {confirm && (
        <Confirm msg="¿Eliminar esta compra?" onConfirm={()=>{delCredit(confirm);setConfirm(null)}} onCancel={()=>setConfirm(null)}/>
      )}
    </>
  )
}

/* ── Últimos movimientos (compras más recientes) ─────────── */
function RecentMovements({ card, cardExpenses, onDelete, onEdit }) {
  const [showAll, setShowAll] = useState(false)
  const taxPct = +card.tax || 0
  const sorted = useMemo(() => {
    return [...cardExpenses].sort((a, b) => {
      const dateDiff = (b.date || '').localeCompare(a.date || '')
      if (dateDiff !== 0) return dateDiff
      return (b.created_at || '').localeCompare(a.created_at || '')
    })
  }, [cardExpenses])
  const items = showAll ? sorted : sorted.slice(0, 6)

  if (sorted.length === 0) return null

  return (
    <div className="recent-movements">
      <div className="recent-head">
        <p className="section-title">Últimos movimientos</p>
        <span className="recent-count">{cardExpenses.length} total</span>
      </div>
      <div className="recent-list">
        {items.map(item => {
          const cat  = getCat(item.category)
          const calc = applyTax(+item.monthly_amount, card.tax)
          return (
            <div key={item.id} className="recent-row">
              <div className="recent-icon" style={{background:cat.color+'22',border:`1px solid ${cat.color}33`}}>
                <span style={{fontSize:16}}>{cat.icon}</span>
              </div>
              <div className="recent-info">
                <p className="recent-desc">{item.description}</p>
                <p className="recent-meta">
                  {cat.label} · {new Date(item.date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}
                  {item.installments > 1 && (
                    <> · <span style={{color:'var(--info)'}}>{item.installments} cuotas</span></>
                  )}
                </p>
              </div>
              <div className="recent-amt">
                <span className="recent-total">${fmt(+item.total_amount)}</span>
                {item.installments > 1 ? (
                  <span className="recent-sub">${fmt(calc.total)}/mes{taxPct>0?' c/imp':''}</span>
                ) : (
                  taxPct > 0 && <span className="recent-sub">c/imp ${fmt(calc.total)}</span>
                )}
              </div>
              <div className="row-actions">
                <button className="icon-btn" onClick={() => onEdit(item)} title="Editar">✎</button>
                <button className="icon-btn" onClick={() => onDelete(item.id)} title="Eliminar">✕</button>
              </div>
            </div>
          )
        })}
      </div>
      {sorted.length > 6 && (
        <button className="show-more-btn" onClick={() => setShowAll(s => !s)}>
          {showAll
            ? `Ver menos (mostrar 6)`
            : `Ver todas (${sorted.length} movimientos)`}
        </button>
      )}
    </div>
  )
}

/* ── Períodos ya cobrados (auto-pagados al llegar el vencimiento) ── */
function PaymentHistory({ card, cardExpenses }) {
  const items = useMemo(
    () => autoPaidPeriods(card, cardExpenses, new Date(), 12),
    [card, cardExpenses]
  )
  if (items.length === 0) return null

  return (
    <div className="payment-history">
      <p className="section-title">Resúmenes cobrados</p>
      <div className="payment-list">
        {items.map(p => (
          <div key={`${p.month}-${p.year}`} className="payment-row">
            <span className="payment-dot"/>
            <div style={{flex:1, minWidth:0}}>
              <p className="payment-period">{MONTHS_ES[p.month-1]} {p.year}</p>
              <p className="payment-meta">
                Cobrado el {p.dueDate.toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})}
              </p>
            </div>
            <span className="payment-amt">${fmt(p.total)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Página principal ────────────────────────────────────── */
export function Credit() {
  const {
    creditCards, creditExpenses, loading,
    addCard, editCard, delCard, addCredit, editCredit,
  } = useCards()
  const { toast } = useToast()

  const [selectedCardId, setSelectedCardId] = useState(null)
  const [cardModal,     setCardModal]    = useState(null)
  const [confirmCard,   setConfirmCard]  = useState(null)
  // expenseModal: false | 'new' | <expense object para editar>
  const [expenseModal,  setExpenseModal] = useState(false)
  const [form,          setForm]         = useState(INIT_EXPENSE)
  const [errs,          setErrs]         = useState({})
  const [busy,          setBusy]         = useState(false)

  const editingExpense = expenseModal && expenseModal !== 'new' ? expenseModal : null

  const selectedCard = creditCards.find(c => c.id === selectedCardId) || creditCards[0] || null

  const cardExpenses = useMemo(
    () => creditExpenses.filter(e => e.card_id === selectedCard?.id),
    [creditExpenses, selectedCard]
  )

  const monthly    = +form.total>0 && +form.installments>0 ? +form.total / +form.installments : 0
  const monthlyTax = selectedCard ? applyTax(monthly, selectedCard.tax) : { total: monthly, taxAmount: 0, base: monthly }

  const openExpenseModal = (expense = null) => {
    if (expense) {
      setForm({
        description:  expense.description || '',
        total:        String(expense.total_amount),
        installments: String(expense.installments),
        category:     expense.category || 'others',
        date:         expense.date,
      })
      setExpenseModal(expense)
    } else {
      setForm(INIT_EXPENSE)
      setExpenseModal('new')
    }
    setErrs({})
  }

  const closeExpenseModal = () => {
    setExpenseModal(false)
    setForm(INIT_EXPENSE)
    setErrs({})
  }

  const handleSaveExpense = async () => {
    const e = {}
    if (!form.description.trim())      e.description  = 'Requerido'
    if (!form.total || +form.total<=0) e.total        = 'Ingresá el monto'
    if (+form.installments < 1)        e.installments = 'Mínimo 1'
    setErrs(e); if (Object.keys(e).length) return
    setBusy(true)
    try {
      const payload = {
        description:  form.description.trim(),
        total_amount: +form.total,
        installments: +form.installments,
        category:     form.category,
        date:         form.date,
      }
      if (editingExpense) {
        await editCredit(editingExpense.id, payload)
        toast.success('Compra actualizada')
      } else {
        await addCredit(payload, selectedCard.id)
        toast.success('Compra registrada')
      }
      closeExpenseModal()
    } catch(ex) { setErrs({form: ex.message}) }
    finally { setBusy(false) }
  }

  const handleSaveCard = async (data) => {
    if (cardModal === 'new') {
      const r = await addCard(data)
      setSelectedCardId(r.id)
      toast.success(`Tarjeta "${data.name}" creada`)
    } else {
      await editCard(cardModal.id, data)
      toast.success('Tarjeta actualizada')
    }
  }

  const handleDeleteCard = async (id) => {
    const name = creditCards.find(c=>c.id===id)?.name
    await delCard(id)
    setSelectedCardId(null); setConfirmCard(null)
    toast.success(`Tarjeta "${name}" eliminada`)
  }

  if (!loading && creditCards.length === 0) {
    return (
      <div className="page fade-up">
        <div className="page-top">
          <div>
            <h1 className="page-title">Tarjetas de Crédito</h1>
            <p className="page-sub">Cuotas, vencimientos, impuestos y límite</p>
          </div>
        </div>
        <div className="empty-card">
          <div className="empty-icon">💳</div>
          <h2>Sin tarjetas todavía</h2>
          <p>Agregá tu primera tarjeta para llevar el control de cuotas, vencimientos, impuesto al sello y límite de crédito.</p>
          <Btn onClick={()=>setCardModal('new')} style={{width:'auto', padding:'12px 28px'}}>
            + Agregar tarjeta
          </Btn>
        </div>
        {cardModal && (
          <CardModal
            initial={cardModal==='new' ? null : cardModal}
            onSave={handleSaveCard}
            onClose={()=>setCardModal(null)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="page fade-up">
      <div className="page-top" style={{marginBottom:16}}>
        <div>
          <h1 className="page-title">Tarjetas de Crédito</h1>
          <p className="page-sub">{creditCards.length} tarjeta{creditCards.length!==1?'s':''} · {creditExpenses.length} compra{creditExpenses.length!==1?'s':''}</p>
        </div>
        <div className="page-actions">
          {selectedCard && (
            <button onClick={()=>setCardModal(selectedCard)} className="cmd-btn cmd-btn-edit" title="Editar tarjeta">
              <span style={{fontSize:13,lineHeight:1}}>✎</span> Editar
            </button>
          )}
          <button onClick={()=>setCardModal('new')} className="cmd-btn cmd-btn-card">
            <span style={{fontSize:14,lineHeight:1,fontWeight:700}}>+</span> Tarjeta
          </button>
          {selectedCard && (
            <button onClick={()=>openExpenseModal()} className="cmd-btn cmd-btn-purchase">
              <span style={{fontSize:14,lineHeight:1,fontWeight:700}}>+</span> Compra
            </button>
          )}
          {selectedCard && (
            <button onClick={()=>setConfirmCard(selectedCard.id)} className="cmd-btn cmd-btn-danger" title="Eliminar tarjeta">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="card-tabs">
        {creditCards.map(card => {
          const isActive = (selectedCard?.id ?? creditCards[0]?.id) === card.id
          return (
            <button key={card.id} onClick={()=>setSelectedCardId(card.id)}
              className={`card-tab${isActive ? ' active' : ''}`}
              style={{
                '--card-color': card.color,
                borderColor: isActive ? card.color : 'var(--border)',
                background:   isActive ? card.color+'18' : 'var(--card)',
                color:        isActive ? card.color : 'var(--text-muted)',
              }}>
              <span className="card-tab-dot" style={{background:card.color}}/>
              <span>{card.name}</span>
              {+card.tax > 0 && <span className="card-tab-tax">+{(+card.tax).toFixed(2)}%</span>}
            </button>
          )
        })}
      </div>

      {loading ? <Spinner/> : selectedCard && (
        <CardPanel
          key={selectedCard.id}
          card={selectedCard}
          cardExpenses={cardExpenses}
          onEditExpense={openExpenseModal}
        />
      )}

      {expenseModal && selectedCard && (
        <Modal
          title={editingExpense
            ? `Editar compra · ${selectedCard.name}`
            : `Agregar compra · ${selectedCard.name}`}
          onClose={closeExpenseModal}>
          <div className="modal-form">
            <Input label="Descripción" value={form.description}
              onChange={e=>setForm(p=>({...p,description:e.target.value}))}
              placeholder="Ej: Notebook Samsung" error={errs.description}/>
            <div className="form-grid-2">
              <Input label="Monto total ($)" type="number" value={form.total}
                onChange={e=>setForm(p=>({...p,total:e.target.value}))}
                placeholder="0" error={errs.total}/>
              <Input label="Cuotas" type="number" value={form.installments}
                onChange={e=>setForm(p=>({...p,installments:e.target.value}))}
                placeholder="1" min="1" error={errs.installments}/>
            </div>
            {monthly > 0 && (
              <div className="monthly-preview">
                <div className="mp-row">
                  <span className="mp-lbl">Cuota mensual{+selectedCard.tax>0?' (c/imp)':''}</span>
                  <span className="mp-val">${fmt(monthlyTax.total)}</span>
                </div>
                {+selectedCard.tax > 0 && (
                  <div className="mp-row mp-row-sub">
                    <span>Base ${fmt2(monthly)} + sello ${fmt2(monthlyTax.taxAmount)}</span>
                    <span>{(+selectedCard.tax).toFixed(2)}%</span>
                  </div>
                )}
              </div>
            )}
            <Select label="Categoría" value={form.category}
              onChange={e=>setForm(p=>({...p,category:e.target.value}))}>
              {EXPENSE_CATS.map(c=><option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </Select>
            <Input label="Fecha de compra" type="date" value={form.date}
              onChange={e=>setForm(p=>({...p,date:e.target.value}))}
              hint="Compras posteriores al cierre se computan desde el mes siguiente."/>
            {errs.form && <p className="auth-err">{errs.form}</p>}
            <div className="modal-actions">
              <Btn variant="ghost" onClick={closeExpenseModal}>Cancelar</Btn>
              <Btn onClick={handleSaveExpense} loading={busy}>
                {editingExpense ? 'Guardar cambios' : 'Confirmar compra'}
              </Btn>
            </div>
          </div>
        </Modal>
      )}

      {cardModal && (
        <CardModal
          initial={cardModal==='new' ? null : {
            name:           cardModal.name,
            description:    cardModal.description || '',
            close_type:     cardModal.close_type || 'day_of_month',
            close_day:      String(cardModal.close_day),
            due_days_after: String(cardModal.due_days_after || 8),
            color:          cardModal.color,
            tax:            cardModal.tax ? String(cardModal.tax) : '',
            credit_limit:   cardModal.credit_limit ? String(cardModal.credit_limit) : '',
          }}
          onSave={handleSaveCard}
          onClose={()=>setCardModal(null)}
        />
      )}

      {confirmCard && (
        <Confirm
          msg="¿Eliminar esta tarjeta? Se eliminarán también todas sus compras y pagos."
          onConfirm={()=>handleDeleteCard(confirmCard)}
          onCancel={()=>setConfirmCard(null)}
        />
      )}
    </div>
  )
}

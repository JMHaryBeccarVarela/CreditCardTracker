import { useMemo, useRef, useEffect } from 'react'
import { useCards } from '../context/CardsContext'
import { Card, Empty, Spinner } from '../components/UI'
import {
  creditForMonth, applyTax, isPeriodAutoPaid, periodDueDate,
  EXPENSE_CATS, getCat,
} from '../lib/categories'

const HORIZON_PAST   = 5   // 5 meses atrás + mes actual = 6 columnas pasadas
const HORIZON_FUTURE = 12  // 12 meses adelante
const COL_WIDTH      = 52  // px por columna (min-width)

const MONTHS_SHORT = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
const MONTHS_ES    = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
const fmt  = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 })
const fmtK = n => {
  const v = Math.abs(+n)
  if (v >= 1_000_000) return `$${(n/1_000_000).toFixed(1)}M`
  if (v >= 1_000)     return `$${(n/1_000).toFixed(0)}k`
  return `$${fmt(n)}`
}

export function Home() {
  const { creditCards, creditExpenses, loading } = useCards()

  const { months, currentIdx, past6, pastTotal, monthMax, avg6, paidMonths } = useMemo(() => {
    const now = new Date()
    const months = []
    // De -HORIZON_PAST a +HORIZON_FUTURE, inclusive
    for (let i = -HORIZON_PAST; i <= HORIZON_FUTURE; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
      const m = d.getMonth() + 1
      const y = d.getFullYear()
      const segments = creditCards.map(c => {
        const own = creditExpenses.filter(e => e.card_id === c.id)
        const cardBase = creditForMonth(own, m, y, c)
        const { total } = applyTax(cardBase, c.tax)
        const paid = isPeriodAutoPaid(c, m, y, now)
        return { card: c, total, paid }
      })
      const total = segments.reduce((s, seg) => s + seg.total, 0)
      const isPaidMonth = segments.length > 0 && segments.every(s => s.total === 0 || s.paid)
      months.push({
        label: MONTHS_SHORT[d.getMonth()],
        m, y, total, segments, isPaidMonth,
        isFuture:  i > 0,
        isCurrent: i === 0,
      })
    }
    const currentIdx = HORIZON_PAST
    const past6 = months.slice(0, HORIZON_PAST + 1) // 5 atrás + actual
    const pastTotal = past6.reduce((s, m) => s + m.total, 0)
    const monthMax = Math.max(...months.map(m => m.total), 1)
    const paidMonths = past6.filter(m => m.total > 0 && m.isPaidMonth).length
    return { months, currentIdx, past6, pastTotal, monthMax, avg6: pastTotal / 6, paidMonths }
  }, [creditCards, creditExpenses])

  // Auto-scroll del chart para centrar el mes actual
  const scrollRef = useRef(null)
  useEffect(() => {
    if (!scrollRef.current || months.length === 0) return
    const el = scrollRef.current
    const colW = el.scrollWidth / months.length
    const target = colW * currentIdx - el.clientWidth / 2 + colW / 2
    el.scrollLeft = Math.max(0, target)
  }, [months.length, currentIdx])

  if (loading) return <div className="page fade-up"><Spinner/></div>

  if (creditCards.length === 0) {
    return (
      <div className="page fade-up">
        <div className="page-top">
          <div>
            <h1 className="page-title">Resumen</h1>
            <p className="page-sub">Inicio · vista general</p>
          </div>
        </div>
        <div className="empty-card">
          <div className="empty-icon">📊</div>
          <h2>Sin datos para mostrar</h2>
          <p>Agregá una tarjeta y registrá compras para ver el desglose mensual y los gráficos.</p>
        </div>
      </div>
    )
  }

  const current = months[currentIdx]
  const prev    = months[currentIdx - 1] || { total: 0 }
  const delta   = current.total - prev.total
  const futureTotal = months.slice(currentIdx + 1).reduce((s, m) => s + m.total, 0)

  return (
    <div className="page fade-up">
      <div className="page-top">
        <div>
          <h1 className="page-title">Resumen</h1>
          <p className="page-sub">6 meses pasados + 12 a futuro · consolidado de tarjetas</p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="kpi-grid">
        <div className="kpi-card kpi-card-primary">
          <span className="kpi-lbl">{current.isPaidMonth ? 'Pagado este mes' : 'A cobrar este mes'}</span>
          <span className="kpi-val">${fmt(current.total)}</span>
          <span className="kpi-sub">{MONTHS_ES[current.m - 1]} {current.y}</span>
          {prev.total > 0 && delta !== 0 && (
            <span className={`kpi-delta ${delta > 0 ? 'up' : 'down'}`}>
              {delta > 0 ? '▲' : '▼'} ${fmt(Math.abs(delta))} vs {MONTHS_SHORT[prev.m - 1]}
            </span>
          )}
        </div>
        <div className="kpi-card">
          <span className="kpi-lbl">Promedio 6 meses</span>
          <span className="kpi-val">${fmt(avg6)}</span>
          <span className="kpi-sub">por mes</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-lbl">Comprometido a futuro</span>
          <span className="kpi-val">${fmt(futureTotal)}</span>
          <span className="kpi-sub">próximos 12 meses</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-lbl">Tarjetas</span>
          <span className="kpi-val">{creditCards.length}</span>
          <span className="kpi-sub">{creditExpenses.length} compra(s) registrada(s)</span>
        </div>
      </div>

      {/* Gráfico de barras stacked — scroll horizontal hasta 12 meses adelante */}
      <Card className="chart-card-pro">
        <div className="chart-head">
          <div>
            <p className="section-title">Resúmenes por mes</p>
            <p className="chart-sub">Barras apiladas · scroll horizontal para ver hasta 12 meses adelante</p>
          </div>
          <div className="chart-legend">
            {creditCards.map(c => (
              <div key={c.id} className="chart-legend-item">
                <span className="chart-legend-dot" style={{background:c.color}}/>
                <span>{c.name}</span>
              </div>
            ))}
          </div>
        </div>

        {(pastTotal === 0 && futureTotal === 0) ? (
          <Empty title="Sin movimientos" sub="Registrá compras para ver el desglose mensual"/>
        ) : (
          <div className="chart-wrap">
            <div className="chart-y-axis">
              {[1, .75, .5, .25, 0].map(p => (
                <span key={p}>{fmtK(monthMax * p)}</span>
              ))}
            </div>
            <div className="chart-scroll" ref={scrollRef}>
              <div className="chart-scroll-inner" style={{ minWidth: `${months.length * COL_WIDTH}px` }}>
                <div className="chart-plot-area">
                  <div className="chart-grid">
                    {[0,1,2,3,4].map(i => <div key={i} className="chart-grid-line"/>)}
                  </div>
                  <div className="chart-bars">
                    {months.map((bar) => {
                      const total = bar.total
                      const heightPct = (total / monthMax) * 100
                      const segs = bar.segments.filter(s => s.total > 0)
                      return (
                        <div
                          key={`${bar.m}-${bar.y}`}
                          className={`chart-col${bar.isCurrent ? ' chart-col-current' : ''}${bar.isFuture ? ' chart-col-future' : ''}`}
                        >
                          <span className="chart-total-lbl">{total > 0 && `$${fmt(total)}`}</span>
                          <div className="chart-stack" style={{height: `${heightPct}%`}}>
                            {segs.map((seg, j) => (
                              <div key={j} className="chart-seg"
                                style={{
                                  flexGrow: seg.total,
                                  background: seg.card.color,
                                  opacity: bar.isFuture ? .42 : (seg.paid ? 1 : .58),
                                  minHeight: segs.length > 1 ? 3 : 0,
                                }}
                                title={`${seg.card.name}: $${fmt(seg.total)}${seg.paid ? ' (cobrado)' : bar.isFuture ? ' (proyectado)' : ' (a cobrar)'}`}/>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
                <div className="chart-x-axis">
                  {months.map(bar => (
                    <span
                      key={`${bar.m}-${bar.y}`}
                      className={`chart-x-lbl${bar.isCurrent ? ' chart-x-lbl-current' : ''}${bar.isFuture ? ' chart-x-lbl-future' : ''}`}
                    >
                      {bar.label}
                      {bar.total > 0 && !bar.isPaidMonth && !bar.isFuture && <span className="chart-pending-dot" title="Pendiente"/>}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Próximos cobros + Consumos por categoría */}
      <div className="home-split">
        <UpcomingPayments creditCards={creditCards} creditExpenses={creditExpenses}/>
        <CategoryPie creditExpenses={creditExpenses}/>
      </div>

      {/* Tabla detallada */}
      {(pastTotal + futureTotal) > 0 && (
        <Card style={{marginTop:16, overflowX:'auto'}}>
          <p className="section-title" style={{marginBottom:14}}>Detalle por tarjeta · mes a mes</p>
          <table className="breakdown-table">
            <thead>
              <tr>
                <th>Tarjeta</th>
                {months.map(m => <th key={`${m.m}-${m.y}`}>{m.label}</th>)}
                <th className="bt-total">Total</th>
              </tr>
            </thead>
            <tbody>
              {creditCards.map(card => {
                const row = months.map(m => {
                  const seg = m.segments.find(s => s.card.id === card.id)
                  return seg ? seg.total : 0
                })
                const rowTotal = row.reduce((s, v) => s + v, 0)
                if (rowTotal === 0) return null
                return (
                  <tr key={card.id}>
                    <td className="bt-card">
                      <span className="chart-legend-dot" style={{background:card.color}}/>
                      {card.name}
                    </td>
                    {row.map((v, i) => <td key={i} className="bt-val">{v > 0 ? `$${fmt(v)}` : '—'}</td>)}
                    <td className="bt-val bt-total">${fmt(rowTotal)}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                {months.map(m => <td key={`${m.m}-${m.y}`} className="bt-val">${fmt(m.total)}</td>)}
                <td className="bt-val bt-total">${fmt(pastTotal + futureTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
    </div>
  )
}

/* ── Próximos pagos (calendar de vencimientos futuros) ─── */
function UpcomingPayments({ creditCards, creditExpenses }) {
  const { upcoming, maxItemAmount } = useMemo(() => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const list = []
    for (let i = 0; i < 9; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
      const m = d.getMonth() + 1
      const y = d.getFullYear()
      for (const c of creditCards) {
        const own = creditExpenses.filter(e => e.card_id === c.id)
        const base = creditForMonth(own, m, y, c)
        if (base === 0) continue
        const { total } = applyTax(base, c.tax)
        const dueDate = periodDueDate(c, m, y)
        if (dueDate < today) continue
        list.push({ card: c, periodMonth: m, periodYear: y, dueDate, total, base })
      }
    }
    list.sort((a, b) => a.dueDate - b.dueDate)

    const byDate = new Map()
    for (const item of list) {
      const key = item.dueDate.toISOString().slice(0, 10)
      if (!byDate.has(key)) byDate.set(key, { date: item.dueDate, items: [], total: 0 })
      const bucket = byDate.get(key)
      bucket.items.push(item)
      bucket.total += item.total
    }
    const upcoming = [...byDate.values()].slice(0, 8)
    const max = Math.max(...upcoming.flatMap(d => d.items.map(it => it.total)), 1)
    return { upcoming, maxItemAmount: max }
  }, [creditCards, creditExpenses])

  return (
    <Card className="upcoming-card">
      <div className="upcoming-head">
        <p className="section-title">Próximos pagos</p>
        <span className="chart-sub">Calendario de vencimientos futuros</span>
      </div>
      {upcoming.length === 0 ? (
        <Empty title="Sin pagos futuros" sub="No hay cuotas comprometidas en los próximos meses"/>
      ) : (
        <div className="upcoming-list">
          {upcoming.map((day, i) => {
            const d = day.date
            const dayN  = d.getDate()
            const monL  = MONTHS_SHORT[d.getMonth()]
            const yearL = d.getFullYear()
            return (
              <div key={i} className="upcoming-row">
                <div className="upcoming-date">
                  <span className="ud-day">{String(dayN).padStart(2,'0')}</span>
                  <span className="ud-mon">{monL}</span>
                  <span className="ud-year">{yearL}</span>
                </div>
                <div className="upcoming-cards">
                  {day.items.map((it, j) => {
                    // Ancho proporcional al monto (mínimo 28% para legibilidad)
                    const widthPct = Math.max(28, (it.total / maxItemAmount) * 100)
                    return (
                      <div key={j} className="upcoming-card-pill" style={{
                        width: `${widthPct}%`,
                        borderColor: `color-mix(in srgb, ${it.card.color} 35%, transparent)`,
                        background: `linear-gradient(90deg,
                          color-mix(in srgb, ${it.card.color} 18%, transparent) 0%,
                          color-mix(in srgb, ${it.card.color} 6%, transparent) 100%)`,
                      }}>
                        <span className="ucp-dot" style={{background:it.card.color}}/>
                        <span className="ucp-name">{it.card.name}</span>
                        <span className="ucp-period">{MONTHS_SHORT[it.periodMonth-1]} {it.periodYear}</span>
                        <span className="ucp-amt">${fmt(it.total)}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="upcoming-total">
                  <span className="ut-lbl">Total</span>
                  <span className="ut-val">${fmt(day.total)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

/* ── Consumos por categoría (pie chart) ──────────────────── */
function CategoryPie({ creditExpenses }) {
  const slices = useMemo(() => {
    const map = new Map()
    let total = 0
    for (const e of creditExpenses) {
      const cat = getCat(e.category)
      const cur = map.get(cat.id) || { ...cat, total: 0, count: 0 }
      cur.total += +e.total_amount
      cur.count += 1
      total += +e.total_amount
      map.set(cat.id, cur)
    }
    const arr = [...map.values()].sort((a, b) => b.total - a.total)
    return arr.map(s => ({ ...s, pct: total > 0 ? s.total / total : 0, totalAll: total }))
  }, [creditExpenses])

  const grandTotal = slices[0]?.totalAll || 0

  return (
    <Card className="pie-card">
      <div className="upcoming-head">
        <p className="section-title">Consumos por categoría</p>
        <span className="chart-sub">Distribución de tus compras</span>
      </div>
      {grandTotal === 0 ? (
        <Empty title="Sin consumos" sub="Registrá compras para ver el desglose"/>
      ) : (
        <div className="pie-wrap">
          <PieSvg slices={slices} grandTotal={grandTotal}/>
          <div className="pie-legend">
            {slices.map(s => (
              <div key={s.id} className="pie-legend-row">
                <span className="pie-legend-dot" style={{background:s.color}}/>
                <span className="pie-legend-icon">{s.icon}</span>
                <span className="pie-legend-name">{s.label}</span>
                <span className="pie-legend-pct">{(s.pct*100).toFixed(1)}%</span>
                <span className="pie-legend-amt">${fmt(s.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}

function PieSvg({ slices, grandTotal }) {
  const size = 180, cx = size/2, cy = size/2, r = 78, rInner = 50
  let acc = 0
  const arcs = slices.map(s => {
    const start = acc
    const end   = acc + s.pct
    acc = end
    return { ...s, start, end }
  })

  const polar = (frac) => {
    const angle = frac * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]
  }
  const polarIn = (frac) => {
    const angle = frac * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner]
  }

  return (
    <div className="pie-svg-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {arcs.length === 1 ? (
          // Caso especial: una sola categoría → ring completo
          <>
            <circle cx={cx} cy={cy} r={r} fill={arcs[0].color}/>
            <circle cx={cx} cy={cy} r={rInner} fill="var(--card)"/>
          </>
        ) : arcs.map((a, i) => {
          const [sx, sy] = polar(a.start)
          const [ex, ey] = polar(a.end)
          const [isx, isy] = polarIn(a.start)
          const [iex, iey] = polarIn(a.end)
          const large = (a.end - a.start) > 0.5 ? 1 : 0
          const d = [
            `M ${sx} ${sy}`,
            `A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`,
            `L ${iex} ${iey}`,
            `A ${rInner} ${rInner} 0 ${large} 0 ${isx} ${isy}`,
            'Z',
          ].join(' ')
          return (
            <path key={i} d={d} fill={a.color} stroke="var(--card)" strokeWidth="2">
              <title>{a.label}: ${fmtN(a.total)} ({(a.pct*100).toFixed(1)}%)</title>
            </path>
          )
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" className="pie-center-lbl">Total</text>
        <text x={cx} y={cy + 14} textAnchor="middle" className="pie-center-val">${fmtCompact(grandTotal)}</text>
      </svg>
    </div>
  )
}

const fmtN = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 })
const fmtCompact = n => {
  const v = Math.abs(+n)
  if (v >= 1_000_000) return `${(n/1_000_000).toFixed(1)}M`
  if (v >= 1_000)     return `${(n/1_000).toFixed(0)}k`
  return fmtN(n)
}

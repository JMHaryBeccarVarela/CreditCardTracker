// ── Categorías para clasificar consumos con tarjeta ───────────
export const EXPENSE_CATS = [
  { id:'food',          label:'Comida',        icon:'🍽',  color:'#F59E0B' },
  { id:'transport',     label:'Transporte',    icon:'🚗',  color:'#3B82F6' },
  { id:'health',        label:'Salud',         icon:'💊',  color:'#10B981' },
  { id:'entertainment', label:'Ocio',          icon:'🎬',  color:'#8B5CF6' },
  { id:'clothes',       label:'Ropa',          icon:'👕',  color:'#EC4899' },
  { id:'home',          label:'Hogar',         icon:'🏠',  color:'#6366F1' },
  { id:'services',      label:'Servicios',     icon:'💡',  color:'#14B8A6' },
  { id:'education',     label:'Educación',     icon:'📚',  color:'#F97316' },
  { id:'tech',          label:'Tecnología',    icon:'💻',  color:'#0EA5E9' },
  { id:'travel',        label:'Viajes',        icon:'✈️',  color:'#F43F5E' },
  { id:'others',        label:'Otros',         icon:'◆',   color:'#506070' },
]

export const ALL_CATS = EXPENSE_CATS

export const getCat = (id) => EXPENSE_CATS.find(c => c.id === id)
  || { id:'others', label:'Otros', icon:'◆', color:'#506070' }

export const CARD_COLORS = [
  '#00FF87','#6366F1','#F59E0B','#EF4444','#EC4899',
  '#3B82F6','#8B5CF6','#14B8A6','#F97316','#FF4757','#64748B',
]

// ══════════════════════════════════════════════════════════════
// Días hábiles (lun–vie). Si hace falta soportar feriados,
// agregar lista de fechas no laborables acá.
// ══════════════════════════════════════════════════════════════
function isWeekend(date) {
  const d = date.getDay()
  return d === 0 || d === 6
}

function prevBusinessDay(date) {
  const d = new Date(date)
  while (isWeekend(d)) d.setDate(d.getDate() - 1)
  return d
}

function nextBusinessDay(date) {
  const d = new Date(date)
  while (isWeekend(d)) d.setDate(d.getDate() + 1)
  return d
}

// ══════════════════════════════════════════════════════════════
// Estrategias de cierre de tarjeta
//
// close_type:
//   'day_of_month'                → close_day del mes (ajusta a hábil anterior)
//   'last_business_day'           → último día hábil del mes
//   'second_to_last_business_day' → anteúltimo día hábil del mes
//
// El vencimiento del resumen es `due_days_after` días corridos
// después del cierre (default 8). Si cae inhábil → hábil siguiente.
// ══════════════════════════════════════════════════════════════

export const CLOSE_TYPES = [
  { id:'day_of_month',                label:'Día fijo del mes',          short:'Día fijo'      },
  { id:'last_business_day',           label:'Último día hábil del mes',   short:'Último hábil' },
  { id:'second_to_last_business_day', label:'Anteúltimo día hábil',        short:'Anteúltimo'   },
]

/** Devuelve el objeto Date del cierre para (year, month=1-12) según la tarjeta. */
export function closeDateFor(card, year, month) {
  const lastDay = new Date(year, month, 0).getDate()
  const type = card.close_type || 'day_of_month'

  if (type === 'last_business_day') {
    return prevBusinessDay(new Date(year, month - 1, lastDay))
  }
  if (type === 'second_to_last_business_day') {
    const last = prevBusinessDay(new Date(year, month - 1, lastDay))
    const back = new Date(last)
    back.setDate(back.getDate() - 1)
    return prevBusinessDay(back)
  }
  // day_of_month: clampea a fin de mes y ajusta a hábil anterior
  const day = Math.min(+card.close_day || 27, lastDay)
  return prevBusinessDay(new Date(year, month - 1, day))
}

/** Devuelve el objeto Date del vencimiento para el período (year, month=1-12). */
export function dueDateFor(card, year, month) {
  const close = closeDateFor(card, year, month)
  const due = new Date(close)
  due.setDate(due.getDate() + (+card.due_days_after || 8))
  return nextBusinessDay(due)
}

// ══════════════════════════════════════════════════════════════
// Helpers de período de facturación
// ══════════════════════════════════════════════════════════════

/** {month (1-12), year} del primer período al que pertenece la compra. */
export function billingStart(dateStr, card) {
  const d = new Date(dateStr + 'T12:00:00')
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  const closeThis = closeDateFor(card, y, m)
  if (d <= closeThis) return { month: m, year: y }
  if (m === 12) return { month: 1, year: y + 1 }
  return { month: m + 1, year: y }
}

/** Nº de cuota (1-N) aplicable a (month,year), o null si no aplica. */
export function installmentForMonth(expense, month, year, card) {
  const start     = billingStart(expense.date, card)
  const startIdx  = start.year * 12 + start.month - 1
  const targetIdx = year * 12 + month - 1
  const num       = targetIdx - startIdx + 1
  return (num >= 1 && num <= expense.installments) ? num : null
}

/** Suma (sin impuesto) de cuotas que caen en (month,year). */
export function creditForMonth(expenses, month, year, card) {
  return expenses.reduce((s, e) => {
    return installmentForMonth(e, month, year, card) !== null ? s + +e.monthly_amount : s
  }, 0)
}

/** Compras con su número de cuota activo en (month,year). */
export function expensesForMonth(expenses, month, year, card) {
  return expenses.map(e => {
    const inst = installmentForMonth(e, month, year, card)
    return inst ? { ...e, _installNum: inst } : null
  }).filter(Boolean)
}

// ══════════════════════════════════════════════════════════════
// Impuesto único por tarjeta
// ══════════════════════════════════════════════════════════════
export function applyTax(baseAmount, taxPercent = 0) {
  const base = +baseAmount || 0
  const pct  = +taxPercent || 0
  const taxAmount = base * (pct / 100)
  return { base, taxAmount, total: base + taxAmount, percent: pct }
}

// ══════════════════════════════════════════════════════════════
// Auto-pago al vencimiento
// ══════════════════════════════════════════════════════════════

/** ¿El período (m,y) ya está pagado automáticamente? */
export function isPeriodAutoPaid(card, billingMonth, billingYear, now = new Date()) {
  const dueDate = dueDateFor(card, billingYear, billingMonth)
  const today   = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return today >= dueDate
}

/** Date del vencimiento de un período. */
export function periodDueDate(card, billingMonth, billingYear) {
  return dueDateFor(card, billingYear, billingMonth)
}

function paidInstallmentsCount(expense, card, now = new Date()) {
  const start = billingStart(expense.date, card)
  const startIdx = start.year * 12 + start.month - 1
  let count = 0
  for (let i = 0; i < expense.installments; i++) {
    const idx = startIdx + i
    const m = (idx % 12) + 1
    const y = Math.floor(idx / 12)
    if (isPeriodAutoPaid(card, m, y, now)) count++
  }
  return count
}

// ══════════════════════════════════════════════════════════════
// Uso del límite
// ══════════════════════════════════════════════════════════════
export function cardUsage(card, expenses, now = new Date()) {
  const own = expenses.filter(e => e.card_id === card.id)
  let used = 0
  let pendingCount = 0
  for (const e of own) {
    const paid      = paidInstallmentsCount(e, card, now)
    const remaining = Math.max(0, e.installments - paid)
    used += remaining * +e.monthly_amount
    if (remaining > 0) pendingCount++
  }
  const tax       = applyTax(used, card.tax)
  const limit     = +card.credit_limit || 0
  const percent   = limit > 0 ? Math.min(1, tax.total / limit) : 0
  const available = limit > 0 ? Math.max(0, limit - tax.total) : null
  return {
    used,
    usedWithTax: tax.total,
    taxAmount:   tax.taxAmount,
    limit,
    available,
    percent,
    pendingCount,
  }
}

/** Lista de períodos auto-pagados (para historial). */
export function autoPaidPeriods(card, expenses, now = new Date(), limit = 12) {
  const own = expenses.filter(e => e.card_id === card.id)
  if (own.length === 0) return []

  const periodKeys = new Set()
  for (const e of own) {
    const start = billingStart(e.date, card)
    const startIdx = start.year * 12 + start.month - 1
    for (let i = 0; i < e.installments; i++) {
      const idx = startIdx + i
      const m = (idx % 12) + 1
      const y = Math.floor(idx / 12)
      periodKeys.add(`${m}-${y}`)
    }
  }

  const result = []
  for (const key of periodKeys) {
    const [m, y] = key.split('-').map(Number)
    if (!isPeriodAutoPaid(card, m, y, now)) continue
    const base = creditForMonth(own, m, y, card)
    if (base === 0) continue
    const { total } = applyTax(base, card.tax)
    result.push({ month: m, year: y, base, total, dueDate: dueDateFor(card, y, m) })
  }
  result.sort((a, b) => (b.year * 12 + b.month) - (a.year * 12 + a.month))
  return result.slice(0, limit)
}

// ══════════════════════════════════════════════════════════════
// Info completa del ciclo actual de una tarjeta
// ══════════════════════════════════════════════════════════════
const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

export function getBillingInfo(card, now = new Date()) {
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const msDay = 86400000

  // Próximo cierre: el de este mes (si todavía no llegó) o el del mes siguiente
  let cm = m, cy = y
  let closeDate = closeDateFor(card, cy, cm)
  if (now > closeDate) {
    cm = m === 12 ? 1 : m + 1
    cy = m === 12 ? y + 1 : y
    closeDate = closeDateFor(card, cy, cm)
  }
  const dueDate = dueDateFor(card, cy, cm)

  // Período previo (ya cerrado, eventualmente vencido)
  const pm = cm === 1 ? 12 : cm - 1
  const py = cm === 1 ? cy - 1 : cy
  const prevDueDate = dueDateFor(card, py, pm)
  const isOverdue = now > prevDueDate
  const daysOverdue = isOverdue ? Math.ceil((now - prevDueDate) / msDay) : 0

  return {
    // Acumulando para próximo cierre
    closeDate,
    closeDay:       closeDate.getDate(),
    closeMonthName: MONTHS_ES[closeDate.getMonth()],
    closeYear:      closeDate.getFullYear(),
    daysToClose:    Math.max(0, Math.ceil((closeDate - now) / msDay)),
    accumMonth:     cm,
    accumYear:      cy,

    // Vencimiento del próximo cierre
    dueDate,
    dueDay:       dueDate.getDate(),
    dueMonthName: MONTHS_ES[dueDate.getMonth()],
    dueYear:      dueDate.getFullYear(),
    daysToDue:    Math.max(0, Math.ceil((dueDate - now) / msDay)),
    billingMonth: cm,
    billingYear:  cy,

    // Período previo (overdue tracking)
    prevBillingMonth: pm,
    prevBillingYear:  py,
    prevDueDate,
    prevDueDay:       prevDueDate.getDate(),
    prevDueMonthName: MONTHS_ES[prevDueDate.getMonth()],
    prevDueYear:      prevDueDate.getFullYear(),
    isOverdue,
    daysOverdue,
  }
}

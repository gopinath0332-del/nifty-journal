// Turns a trade into form values and back into the Firestore fields that changed.
import { CHARGES, round2, tradeDate } from './calculations.js'

const CHARGE_KEYS = CHARGES.map(([key]) => key)

export function toForm(trade) {
  return {
    entry_time: trade.entry_time.slice(0, 16),
    entry_price: trade.entry_price ?? '',
    lot_size: trade.lot_size ?? '',
    exit_time: trade.exit_time?.slice(0, 16) ?? `${tradeDate(trade)}T15:20`,
    exit_price: trade.exit_price ?? '',
    exit_reason: trade.exit_reason ?? '',
    charges: Object.fromEntries(CHARGE_KEYS.map((key) => [key, trade.charges?.[key] ?? ''])),
  }
}

const sameCharges = (form, trade) =>
  !!trade.charges && CHARGE_KEYS.every((key) => form.charges[key] === (trade.charges[key] ?? ''))

export function totals(form, trade) {
  const samePrices =
    trade.gross_pnl != null && ['entry_price', 'exit_price', 'lot_size'].every((key) => form[key] === trade[key])
  const gross = samePrices ? trade.gross_pnl : round2((form.exit_price - form.entry_price) * form.lot_size)
  // Stored lines are rounded, so adding them up can miss the recorded total by a paisa.
  const charges =
    sameCharges(form, trade) && trade.charges.total != null
      ? trade.charges.total
      : round2(CHARGE_KEYS.reduce((total, key) => total + (+form.charges[key] || 0), 0))
  return { gross, charges, net: round2(gross - charges) }
}

/** First problem as { field, message }, or null when the form can be saved. */
export function validate(form) {
  const bad = (field, message) => ({ field, message })
  if (!form.entry_time) return bad('entry_time', 'Enter the entry time.')
  if (!(form.entry_price > 0)) return bad('entry_price', 'Enter an entry premium above 0.')
  if (!(form.lot_size > 0 && Number.isInteger(form.lot_size))) return bad('lot_size', 'Enter a whole quantity above 0.')
  if (!form.exit_time) return bad('exit_time', 'Enter the exit time.')
  if (form.exit_time < form.entry_time) return bad('exit_time', 'The exit cannot be before the entry.')
  if (form.exit_price === '' || !(form.exit_price >= 0)) return bad('exit_price', 'Enter the exit premium (0 if it expired worthless).')
  for (const [key, label] of CHARGES) {
    const amount = form.charges[key]
    if (key === 'brokerage' && amount === '') return bad(key, 'Enter the brokerage, or 0 if there was none.')
    if (amount !== '' && !(amount >= 0)) return bad(key, `${label} cannot be negative.`)
  }
  return null
}

/** Only the fields that differ from the stored trade. Empty when nothing changed. */
export function changes(form, trade) {
  const { gross, charges, net } = totals(form, trade)
  // Keep the stored seconds when the minute was not edited.
  const time = (stored, value) => (stored?.slice(0, 16) === value ? stored : `${value}:00+05:30`)
  const next = {
    entry_time: time(trade.entry_time, form.entry_time),
    entry_price: form.entry_price,
    lot_size: form.lot_size,
    exit_time: time(trade.exit_time, form.exit_time),
    exit_price: form.exit_price,
    exit_reason: form.exit_reason.trim() || null,
    gross_pnl: gross,
    pnl: net,
    status: 'CLOSED',
  }
  const changed = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== (trade[key] ?? null)))
  if (!sameCharges(form, trade)) {
    // A blank charge is saved as null, meaning "not entered", so it is never mistaken for a real ₹0.
    const entered = Object.fromEntries(CHARGE_KEYS.map((key) => [key, form.charges[key] === '' ? null : form.charges[key]]))
    changed.charges = { ...entered, total: charges, source: 'manual' }
  }
  return changed
}

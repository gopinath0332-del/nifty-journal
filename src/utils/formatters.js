// Money uses Indian grouping (₹1,05,475.50) with the sign before the symbol (-₹52,302).
import { weeklyExpiry } from './calculations.js'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const inr = (value, decimals = 2) =>
  Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

const signOf = (value, text, showPlus) => (value < 0 && /[1-9]/.test(text) ? '-' : showPlus ? '+' : '')

export function rs(value, decimals = 2, showPlus = false) {
  const text = inr(value, decimals)
  return `${signOf(value, text, showPlus)}₹${text}`
}

/** Short form for narrow calendar cells: ₹4,187 but ₹2.55L and ₹1.20Cr. */
export function rsShort(value) {
  const size = Math.abs(value)
  if (size >= 99_99_500) return `${value < 0 ? '-' : '+'}₹${inr(size / 1_00_00_000)}Cr`
  if (size >= 99_999.5) return `${value < 0 ? '-' : '+'}₹${inr(size / 1_00_000)}L`
  return rs(value, 0, true)
}

export function percent(value, decimals = 1) {
  const text = Math.abs(value).toFixed(decimals)
  return `${signOf(value, text, true)}${text}%`
}

// Trade times are ISO strings already in IST (+05:30), so slicing is exact on any device.
export const dayMonth = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3)}`
export const clock = (iso) => (iso ? iso.slice(11, 16) : '')
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
export const contract = (trade) => `${trade.strike} ${trade.option_type}`

export function heldFor(trade) {
  const minutes = Math.round((new Date(trade.exit_time) - new Date(trade.entry_time)) / 60000)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function expiryText(symbol) {
  const date = weeklyExpiry(symbol)
  return date ? `expiry ${dayMonth(date)}` : 'monthly expiry'
}

// Made-up trades held in memory, for `npm run demo`. Never included in a normal build.
// Add ?fail=stale or ?fail=permission-denied before the # in the address to see a save fail.
const CHARGE = (stt) => ({ brokerage: 40, stt, exchange_turnover_fee: 10, gst: 9, stamp_duty: 1, sebi_turnover_fee: 0.03, total: Math.round((60.03 + stt) * 100) / 100 })
const year = new Date().getFullYear()
const pad = (n) => String(n).padStart(2, '0')

function make(date, i, move, more = {}) {
  const call = i % 3 !== 1
  const strike = 24000 + (i % 5) * 50
  const entry = 180 + (i % 7) * 15
  const exit = Math.max(0, entry + move)
  const charges = CHARGE(Math.round(exit * 65 * 0.15) / 100)
  const gross = Math.round((exit - entry) * 6500) / 100
  return {
    id: `DEMO_${date}_${i}`,
    data: {
      strategy_name: i % 4 ? 'DEMO_BREAKOUT' : 'DEMO_REVERSAL', symbol: `NIFTY${String(year).slice(2)}DEC${strike}${call ? 'CE' : 'PE'}`,
      option_type: call ? 'CE' : 'PE', strike, spot_price: strike + (call ? 62.4 : -71.15), lot_size: 65, live_trade: i % 6 !== 0,
      entry_time: `${date}T${pad(9 + (i % 2))}:${pad(20 + (i % 8) * 5)}:00+05:30`, entry_price: entry,
      exit_time: `${date}T${pad(11 + (i % 4))}:10:00+05:30`, exit_price: exit, exit_reason: i % 2 ? 'ST Flip Exit' : 'EOD 15:20 Watchdog Exit',
      status: 'CLOSED', gross_pnl: gross, pnl: Math.round((gross - charges.total) * 100) / 100, charges,
      indicators_at_entry: { rsi: call ? 74.2 : 25.6, bull_trend: call, bear_trend: !call, r1: strike + 130, s1: strike - 160, upper_bb: strike + 95, lower_bb: strike - 110 },
      greeks_at_entry: { iv: 14.2, delta: call ? 0.64 : -0.64, time_to_expiry_days: i % 5 ? 4.2 : 0.25 },
      created_at: `${date}T09:30:00+05:30`, updated_at: `${date}T15:30:00+05:30`, ...more,
    },
  }
}
const missing = { exit_time: null, exit_price: null, exit_reason: null, status: 'OPEN', gross_pnl: null, pnl: null, charges: null }
const moves = [42, 18.5, -21, -33.4, 12, 55, -8, -47.5, 26, 31]

let trades = [
  ...moves.map((move, i) => make(`${year - 1}-${pad(2 + i)}-12`, i, -move)),
  ...moves.map((move, i) => make(`${year}-01-${pad(5 + i)}`, i, move, i === 4 ? missing : {})),
  make(`${year}-01-05`, 11, -14),
  make(`${year}-01-20`, 12, 1, { greeks_at_entry: null, indicators_at_entry: null, entry_expected_price: 254, exit_expected_price: 256 }),
  make(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), 13, 0, missing),
]
let notify = () => {}
let setUser = () => {}
const user = { email: 'demo@example.com' }

export const watchUser = (onUser) => { setUser = onUser; onUser(user); return () => {} }
export const signIn = async () => setUser(user)
export const signOut = async () => setUser(null)
export const watchTrades = (onTrades) => { notify = () => onTrades(trades); notify(); return () => { notify = () => {} } }
async function pretendToSave() {
  await new Promise((resolve) => setTimeout(resolve, 400))
  const code = new URLSearchParams(location.search).get('fail')
  if (code) throw Object.assign(new Error(code), { code })
}
export async function createTrade(trade) {
  await pretendToSave()
  if (trades.some((t) => t.id === trade.trade_id)) throw Object.assign(new Error('exists'), { code: 'already-exists' })
  trades = [...trades, { id: trade.trade_id, data: trade }]
  notify()
}
export async function updateTrade(id, fields) {
  await pretendToSave()
  trades = trades.map((t) => (t.id === id ? { id, data: { ...t.data, ...fields } } : t))
  notify()
}

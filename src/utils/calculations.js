// Pure trade maths. Every P&L uses the stored `pnl`, which is net of charges.
export const STARTING_CAPITAL = 1_00_000 // same as nifty-strike-engine's initial_capital
export const SLIPPAGE_POINTS = 1 // per round trip, the engine's backtest default

export const CHARGES = [
  ['brokerage', 'Brokerage', '₹20 per order, ₹40 per round trip'],
  ['stt', 'STT', '0.15% of sell value'],
  ['exchange_turnover_fee', 'Exchange fee', '0.03553% of turnover'],
  ['gst', 'GST', '18% of brokerage + exchange + SEBI'],
  ['stamp_duty', 'Stamp duty', '0.003% of buy value, to the nearest rupee'],
  ['sebi_turnover_fee', 'SEBI fee', '₹10 per crore of turnover'],
]

export const round2 = (v) => Math.round((v + Number.EPSILON * Math.sign(v)) * 100) / 100
export const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0)

export const tradeDate = (trade) => trade.entry_time.slice(0, 10)
export const tradeYear = (trade) => trade.entry_time.slice(0, 4)
export const tradeMonth = (trade) => +trade.entry_time.slice(5, 7) // 1 to 12
export const isClosed = (trade) => trade.pnl != null
export const strategyOf = (trade) => trade.strategy_name || 'Not recorded'
export const entryHour = (trade) => +trade.entry_time.slice(11, 13)
/** 0 is Monday, 6 is Sunday. */
export const weekdayOf = (trade) => (new Date(tradeDate(trade)).getUTCDay() + 6) % 7

/** Weekly symbols carry the expiry date (NIFTY31D0824000PE is 8 Dec 2031); monthly ones do not. */
export function weeklyExpiry(symbol) {
  const m = /^NIFTY(\d\d)([1-9OND])(\d\d)\d{4,5}[CP]E$/.exec(symbol ?? '')
  if (!m) return null
  const month = { O: 10, N: 11, D: 12 }[m[2]] ?? +m[2]
  return `20${m[1]}-${String(month).padStart(2, '0')}-${m[3]}`
}

/** True on expiry day, false on other days, null when it cannot be told. */
export function isExpiryDay(trade) {
  const weekly = weeklyExpiry(trade.symbol)
  if (weekly) return weekly === tradeDate(trade)
  // shortcut: monthly symbols carry no day, so this trusts the engine's time to expiry; work out the last Tuesday if manual monthly trades become common.
  const days = trade.greeks_at_entry?.time_to_expiry_days
  return days == null ? null : days < 1
}
export const istToday = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
/** Open today: the engine may still be managing it. Open from an earlier day: its exit was never recorded. */
export const isRunning = (trade, today = istToday()) => !isClosed(trade) && tradeDate(trade) >= today

export const chargesOf = (trade) =>
  trade.charges?.total ?? (trade.gross_pnl == null ? 0 : round2(trade.gross_pnl - trade.pnl))
export const grossOf = (trade) => trade.gross_pnl ?? round2(trade.pnl + chargesOf(trade))
export const buyValue = (trade) => trade.entry_price * trade.lot_size
export const pnlPercent = (trade) => (isClosed(trade) && buyValue(trade) > 0 ? (trade.pnl / buyValue(trade)) * 100 : null)
/** The engine can save the Nifty level as the entry price when it gets neither a fill nor a quote. */
export const hasOddEntryPrice = (trade) => trade.spot_price > 0 && trade.entry_price > trade.spot_price / 2

export function summarize(closed) {
  const wins = closed.filter((t) => t.pnl > 0)
  const losses = closed.filter((t) => t.pnl < 0)
  const won = round2(sum(wins, (t) => t.pnl))
  const lost = round2(-sum(losses, (t) => t.pnl))
  const avgWin = wins.length ? won / wins.length : null
  const avgLoss = losses.length ? -lost / losses.length : null
  const net = round2(sum(closed, (t) => t.pnl))
  return {
    trades: closed.length,
    wins: wins.length,
    losses: losses.length,
    won,
    lost,
    net,
    gross: round2(sum(closed, grossOf)),
    charges: round2(sum(closed, chargesOf)),
    avgWin,
    avgLoss,
    average: closed.length ? net / closed.length : null,
    winRate: closed.length ? (wins.length / closed.length) * 100 : null,
    rewardToRisk: avgWin != null && avgLoss != null ? avgWin / -avgLoss : null,
    profitFactor: lost ? won / lost : null,
  }
}

export function byDay(closed) {
  const days = new Map()
  for (const t of closed) days.set(tradeDate(t), round2((days.get(tradeDate(t)) ?? 0) + t.pnl))
  return [...days].map(([date, net]) => ({ date, net })).sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** `closed` must be in entry order and not empty. */
export function performance(closed, startEquity = STARTING_CAPITAL) {
  const days = byDay(closed)
  const best = days.reduce((a, b) => (b.net > a.net ? b : a))
  const worst = days.reduce((a, b) => (b.net < a.net ? b : a))

  let wins = 0, losses = 0, winStreak = 0, lossStreak = 0
  for (const { pnl } of closed) {
    wins = pnl > 0 ? wins + 1 : 0
    losses = pnl < 0 ? losses + 1 : 0
    winStreak = Math.max(winStreak, wins)
    lossStreak = Math.max(lossStreak, losses)
  }

  // Same method as the engine's generate_html_report.py: sample deviation over days traded.
  const mean = sum(days, (d) => d.net) / days.length
  const deviation = days.length > 1 ? Math.sqrt(sum(days, (d) => (d.net - mean) ** 2) / (days.length - 1)) : 0

  let equity = startEquity, peak = startEquity, peakDate = null
  let drawdown = { amount: 0, percent: 0, from: null, to: null }
  for (const { date, net } of days) {
    equity += net
    if (equity >= peak) {
      peak = equity
      peakDate = date
    } else if (peak - equity > drawdown.amount) {
      drawdown = { amount: round2(peak - equity), percent: ((peak - equity) / peak) * 100, from: peakDate, to: date }
    }
  }
  return { days: days.length, best, worst, winStreak, lossStreak, sharpe: deviation ? (mean / deviation) * Math.sqrt(252) : null, drawdown }
}

export const startingEquity = (allTrades, year) =>
  STARTING_CAPITAL + sum(allTrades.filter((t) => isClosed(t) && tradeYear(t) < year), (t) => t.pnl)

/** Positive is a cost. Trades without both quotes fall back to the backtest estimate, never to zero. */
export function slippage(closed) {
  let amount = 0, measured = 0
  for (const t of closed) {
    if (t.entry_expected_price != null && t.exit_expected_price != null && t.exit_price != null) {
      amount += (t.entry_price - t.entry_expected_price + t.exit_expected_price - t.exit_price) * t.lot_size
      measured++
    } else amount += SLIPPAGE_POINTS * t.lot_size
  }
  return { amount: round2(amount), measured, kind: !measured ? 'estimated' : measured === closed.length ? 'measured' : 'partly measured' }
}

export function chargeLines(closed) {
  return CHARGES.map(([key, label, rule]) => ({ key, label, rule, amount: round2(sum(closed, (t) => t.charges?.[key] ?? 0)) }))
    .sort((a, b) => b.amount - a.amount)
}

export function groupBy(list, keyOf) {
  const groups = new Map()
  for (const item of list) {
    const key = keyOf(item)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return [...groups]
}

export const exitKind = (trade) =>
  /^EOD/.test(trade.exit_reason) ? 'End of day' : /^ST /.test(trade.exit_reason) ? 'Supertrend flip' : 'Other'

/** Weeks of a month, Monday first. Weekend columns appear only when a weekend has a trade (special sessions). */
export function calendarWeeks(year, month, trades) {
  const weekday = (date) => (date.getUTCDay() + 6) % 7
  const columns = trades.some((t) => weekday(new Date(tradeDate(t))) > 4) ? 7 : 5
  const perDay = new Map(groupBy(trades, tradeDate))
  const cursor = new Date(Date.UTC(year, month - 1, 1))
  cursor.setUTCDate(1 - weekday(cursor))
  const weeks = []
  while (cursor <= new Date(Date.UTC(year, month, 0))) {
    const days = []
    for (let i = 0; i < 7; i++, cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      if (i >= columns) continue
      const date = cursor.toISOString().slice(0, 10)
      const inMonth = cursor.getUTCMonth() === month - 1
      const list = inMonth ? perDay.get(date) ?? [] : []
      const closed = list.filter(isClosed)
      days.push({ date, inMonth, trades: list, open: list.filter((t) => !isClosed(t)), net: closed.length ? round2(sum(closed, (t) => t.pnl)) : null })
    }
    if (!days.some((d) => d.inMonth)) continue
    const traded = days.filter((d) => d.net != null)
    weeks.push({ days, net: traded.length ? round2(sum(traded, (d) => d.net)) : null })
  }
  return { columns, weeks }
}

/** Returns null for a document that has no usable date, so one bad record cannot break every page. */
export function normalizeTrade(id, data) {
  const entryTime = typeof data.entry_time === 'string' ? data.entry_time : data.created_at
  return typeof entryTime === 'string' ? { ...data, id, entry_time: entryTime } : null
}

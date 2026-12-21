import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calendarWeeks, chargeLines, chargesOf, entryHour, grossOf, hasOddEntryPrice, isExpiryDay, isRunning, strategyOf, weekdayOf, weeklyExpiry, istToday, normalizeTrade, performance,
  pnlPercent, slippage, startingEquity, summarize,
} from '../src/utils/calculations.js'

const trade = (date, pnl, more = {}) => ({
  id: date, entry_time: `${date}T09:30:00+05:30`, entry_price: 100, lot_size: 50, pnl,
  gross_pnl: pnl == null ? null : pnl + 80, charges: pnl == null ? null : { total: 80, brokerage: 40, stt: 40 }, ...more,
})
const year = [trade('2031-01-06', 1000), trade('2031-01-07', 500), trade('2031-01-08', -200), trade('2031-01-09', -700), trade('2031-01-10', 400)]

test('summary adds up and ratios match by hand', () => {
  const s = summarize(year)
  assert.deepEqual([s.net, s.gross, s.charges, s.wins, s.losses], [1000, 1400, 400, 3, 2])
  assert.equal(s.profitFactor.toFixed(4), (1900 / 900).toFixed(4))
  assert.equal(s.rewardToRisk.toFixed(4), (1900 / 3 / 450).toFixed(4))
  assert.equal(summarize([]).winRate, null)
  assert.equal(summarize([year[0]]).profitFactor, null)
})

test('performance: best, worst, streaks, drawdown and Sharpe', () => {
  const p = performance(year, 100000)
  assert.deepEqual([p.best.net, p.worst.net, p.winStreak, p.lossStreak], [1000, -700, 2, 2])
  assert.deepEqual([p.drawdown.amount, p.drawdown.from, p.drawdown.to], [900, '2031-01-07', '2031-01-09'])
  assert.equal(p.drawdown.percent.toFixed(4), ((900 / 101500) * 100).toFixed(4))
  // mean 200, sample deviation sqrt(1740000 / 4)
  assert.equal(p.sharpe.toFixed(6), ((200 / Math.sqrt(435000)) * Math.sqrt(252)).toFixed(6))
  assert.equal(performance([year[0]]).sharpe, null)
})

test('two trades on one day count as one day', () => {
  const p = performance([trade('2031-01-06', 900), trade('2031-01-06', -300)])
  assert.deepEqual([p.days, p.best.net, p.drawdown.amount], [1, 600, 0])
})

test('missing gross or charges are derived, not shown as zero', () => {
  assert.equal(chargesOf({ pnl: 900, gross_pnl: 1000 }), 100)
  assert.equal(grossOf({ pnl: 900, charges: { total: 100 } }), 1000)
})

test('P&L % is net over buy value', () => {
  assert.equal(pnlPercent(trade('2031-01-06', 500)), 10)
  assert.equal(pnlPercent(trade('2031-01-06', null)), null)
})

test('slippage uses quotes when both exist and the estimate otherwise', () => {
  const measured = trade('2031-01-06', 1, { entry_expected_price: 99, exit_expected_price: 121, exit_price: 120.5 })
  assert.deepEqual(slippage([measured]), { amount: 75, measured: 1, kind: 'measured' })
  assert.deepEqual(slippage([measured, trade('2031-01-07', 1, { entry_expected_price: 99, exit_expected_price: null })]), { amount: 125, measured: 1, kind: 'partly measured' })
  assert.equal(slippage([year[0]]).kind, 'estimated')
})

test('starting equity carries earlier years only', () => {
  assert.equal(startingEquity([trade('2030-05-01', 2500), ...year], '2031'), 102500)
})

test('charge lines are sorted by size', () => {
  const lines = chargeLines([trade('2031-01-06', 1, { charges: { total: 60, brokerage: 20, stt: 40 } })])
  assert.deepEqual(lines.slice(0, 2).map((l) => [l.key, l.amount]), [['stt', 40], ['brokerage', 20]])
})

test('only a trade opened today counts as running', () => {
  assert.equal(isRunning(trade('2031-01-06', null), '2031-01-06'), true)
  assert.equal(isRunning(trade('2031-01-06', null), '2031-01-07'), false)
  assert.equal(istToday(new Date('2031-01-06T19:00:00Z')), '2031-01-07')
})

test('a Nifty level saved as the entry price is flagged', () => {
  assert.equal(hasOddEntryPrice({ entry_price: 24010, spot_price: 24010 }), true)
  assert.equal(hasOddEntryPrice({ entry_price: 250, spot_price: 24010 }), false)
})

test('calendar starts on the right weekday and sums each week', () => {
  const { columns, weeks } = calendarWeeks(2031, 1, year) // 1 Jan 2031 is a Wednesday
  assert.equal(columns, 5)
  assert.deepEqual(weeks[0].days.map((d) => d.inMonth), [false, false, true, true, true])
  assert.equal(weeks[1].days[0].date, '2031-01-06')
  assert.equal(weeks[1].net, 1000)
  assert.equal(weeks.at(-1).days.at(-1).date, '2031-01-31')
})

test('calendar skips an all-weekend first week and shows weekends only when traded', () => {
  const march = calendarWeeks(2031, 3, []) // 1 March 2031 is a Saturday
  assert.equal(march.weeks[0].days[0].date, '2031-03-03')
  const special = calendarWeeks(2031, 3, [trade('2031-03-01', 300)])
  assert.equal(special.columns, 7)
  assert.equal(special.weeks[0].days[5].net, 300)
})

test('a document without any date is skipped', () => {
  assert.equal(normalizeTrade('x', {}), null)
  assert.equal(normalizeTrade('x', { created_at: '2031-01-06T09:30:00+05:30' }).entry_time, '2031-01-06T09:30:00+05:30')
})

test('entry hour, weekday and strategy', () => {
  const t = trade('2031-01-06', 100, { entry_time: '2031-01-06T14:05:00+05:30' })
  assert.deepEqual([entryHour(t), weekdayOf(t), weekdayOf(trade('2031-01-12', 0))], [14, 0, 6]) // a Monday, then a Sunday
  assert.deepEqual([strategyOf({ strategy_name: 'V9' }), strategyOf({ strategy_name: '' })], ['V9', 'Not recorded'])
})

test('expiry day from weekly symbols, else from time to expiry', () => {
  assert.equal(weeklyExpiry('NIFTY31D0824000PE'), '2031-12-08')
  assert.equal(weeklyExpiry('NIFTY3130424000CE'), '2031-03-04')
  assert.equal(weeklyExpiry('NIFTY31DEC24000PE'), null)
  assert.equal(isExpiryDay(trade('2031-12-08', 0, { symbol: 'NIFTY31D0824000PE' })), true)
  assert.equal(isExpiryDay(trade('2031-12-05', 0, { symbol: 'NIFTY31D0824000PE', greeks_at_entry: { time_to_expiry_days: 0.2 } })), false)
  assert.equal(isExpiryDay(trade('2031-12-30', 0, { symbol: 'NIFTY31DEC24000PE', greeks_at_entry: { time_to_expiry_days: 0.25 } })), true)
  assert.equal(isExpiryDay(trade('2031-12-29', 0, { symbol: 'NIFTY31DEC24000PE', greeks_at_entry: { time_to_expiry_days: 1.25 } })), false)
  assert.equal(isExpiryDay(trade('2031-12-29', 0, { symbol: 'NIFTY31DEC24000PE' })), null)
})

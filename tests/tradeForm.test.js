import test from 'node:test'
import assert from 'node:assert/strict'
import { blankForm, changes, newTrade, sameContract, toForm, totals, validate, validateNew } from '../src/utils/tradeForm.js'

const charges = { brokerage: 40, stt: 20.01, exchange_turnover_fee: 10.01, gst: 9.01, stamp_duty: 1, sebi_turnover_fee: 0.02, total: 80.04, buy_charges: 30 }
const closed = {
  entry_time: '2031-01-06T09:30:05.123+05:30', entry_price: 200, lot_size: 50, exit_time: '2031-01-06T11:00:09.5+05:30',
  exit_price: 220, exit_reason: 'ST Flip Exit', gross_pnl: 1000, pnl: 919.96, status: 'CLOSED', charges,
}
const open = { entry_time: '2031-01-07T09:30:00+05:30', entry_price: 200, lot_size: 50, exit_time: null, exit_price: null, exit_reason: null, pnl: null, status: 'OPEN' }

test('saving an untouched trade changes nothing, even when the lines miss the total by a paisa', () => {
  const form = toForm(closed)
  assert.equal(totals(form, closed).net, 919.96)
  assert.deepEqual(changes(form, closed), {})
})

test('editing the exit price rewrites only the price and P&L', () => {
  const form = { ...toForm(closed), exit_price: 230 }
  assert.deepEqual(changes(form, closed), { exit_price: 230, gross_pnl: 1500, pnl: 1419.96 })
})

test('editing a charge recalculates the total and marks it manual', () => {
  const form = toForm(closed)
  form.charges.stt = 25
  const update = changes(form, closed)
  assert.equal(update.charges.total, 85.04)
  assert.equal(update.charges.source, 'manual')
  assert.equal('buy_charges' in update.charges, false)
  assert.equal(update.pnl, 914.96)
})

test('adding a missing exit closes the trade', () => {
  const form = toForm(open)
  assert.equal(form.exit_time, '2031-01-07T15:20')
  assert.equal(validate(form).field, 'exit_price')
  form.exit_price = 0
  assert.equal(validate(form).field, 'brokerage')
  form.charges.brokerage = 60
  assert.equal(validate(form), null)
  const update = changes(form, open)
  assert.deepEqual([update.status, update.exit_time, update.gross_pnl, update.pnl], ['CLOSED', '2031-01-07T15:20:00+05:30', -10000, -10060])
})

test('only brokerage is required, and blank charges are saved as not entered', () => {
  const form = { ...toForm(open), exit_price: 210 }
  form.charges.brokerage = 97
  assert.equal(validate(form), null)
  const { charges: saved, pnl } = changes(form, open)
  assert.deepEqual([saved.brokerage, saved.stt, saved.gst, saved.total, pnl], [97, null, null, 97, 403])
  assert.deepEqual(changes(toForm({ ...open, ...changes(form, open) }), { ...open, ...changes(form, open) }), {})
  form.charges.stt = -1
  assert.equal(validate(form).field, 'stt')
})

test('bad values are rejected at the right field', () => {
  const bad = (edit) => validate({ ...toForm(closed), ...edit })?.field
  assert.equal(bad({ entry_time: '' }), 'entry_time')
  assert.equal(bad({ entry_price: 0 }), 'entry_price')
  assert.equal(bad({ lot_size: 1.5 }), 'lot_size')
  assert.equal(bad({ exit_time: '2031-01-06T09:00' }), 'exit_time')
  assert.equal(bad({ exit_price: -1 }), 'exit_price')
  assert.equal(validate(toForm(closed)), null)
})

const filled = (edit = {}) => {
  const form = { ...blankForm({ strategy_name: 'DEMO', lot_size: 50 }), strike: 24000, option_type: 'PE', entry_time: '2031-01-08T09:31', entry_price: 200, exit_time: '2031-01-08T11:00', exit_price: 220, ...edit }
  form.charges.brokerage = 97
  return form
}
const now = '2031-01-08T16:00:00.000+05:30'

test('a trade added by hand is saved as a closed trade in the engine format', () => {
  const form = filled()
  assert.equal(validateNew(form, now), null)
  const trade = newTrade(form)
  assert.equal(trade.trade_id, 'MANUAL_20310108_0931_24000PE')
  assert.deepEqual(
    [trade.strategy_name, trade.lot_size, trade.entry_time, trade.exit_time, trade.gross_pnl, trade.pnl, trade.status, trade.live_trade, trade.exit_reason, trade.charges.total],
    ['DEMO', 50, '2031-01-08T09:31:00+05:30', '2031-01-08T11:00:00+05:30', 1000, 903, 'CLOSED', true, null, 97],
  )
  assert.equal(Object.values(trade).includes(undefined), false) // Firestore refuses undefined
  assert.deepEqual(changes(toForm(trade), trade), {})
})

test('a new trade needs a contract and cannot end in the future', () => {
  const bad = (edit) => validateNew(filled(edit), now)?.field
  assert.equal(validateNew(blankForm(), now).field, 'strike')
  assert.equal(bad({ option_type: '' }), 'option_type')
  assert.equal(bad({ strategy_name: ' ' }), 'strategy_name')
  assert.equal(bad({ entry_time: '' }), 'entry_time')
  assert.equal(bad({ exit_time: '2031-01-09T09:30' }), 'exit_time')
})

test('a likely repeat is found by day and contract', () => {
  const saved = { entry_time: '2031-01-08T09:30:00+05:30', strike: 24000, option_type: 'PE' }
  assert.equal(sameContract(filled(), [saved, { ...saved, option_type: 'CE' }]).length, 1)
  assert.equal(sameContract(blankForm(), [saved]).length, 0)
})

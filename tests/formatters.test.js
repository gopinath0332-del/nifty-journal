import test from 'node:test'
import assert from 'node:assert/strict'
import { contract, dayMonth, expiryText, heldFor, inr, percent, rs, rsShort } from '../src/utils/formatters.js'

test('rupees use Indian grouping with the sign first', () => {
  assert.equal(inr(2398494, 0), '23,98,494')
  assert.equal(rs(12345678.9), '₹1,23,45,678.90')
  assert.equal(rs(-52302, 0), '-₹52,302')
  assert.equal(rs(1250, 0, true), '+₹1,250')
  assert.equal(rs(999, 0), '₹999')
  assert.equal(rs(-0.001), '₹0.00')
})

test('short rupees stay narrow from a lakh up', () => {
  assert.equal(rsShort(-4186.65), '-₹4,187')
  assert.equal(rsShort(99999.4), '+₹99,999')
  assert.equal(rsShort(99999.6), '+₹1.00L')
  assert.equal(rsShort(-254615.5), '-₹2.55L')
  assert.equal(rsShort(12000000), '+₹1.20Cr')
})

test('percent, dates, contract and expiry', () => {
  assert.equal(percent(-21.86), '-21.9%')
  assert.equal(percent(-0.01), '+0.0%')
  assert.equal(dayMonth('2031-03-05T09:20:00+05:30'), '5 Mar')
  assert.equal(contract({ strike: 24000, option_type: 'CE' }), '24000 CE')
  assert.equal(expiryText('NIFTY31D0824000PE'), 'expiry 8 Dec')
  assert.equal(expiryText('NIFTY3130424000CE'), 'expiry 4 Mar')
  assert.equal(expiryText('NIFTY31DEC24000PE'), 'monthly expiry')
  assert.equal(heldFor({ entry_time: '2031-03-05T09:20:00+05:30', exit_time: '2031-03-05T12:35:00+05:30' }), '3h 15m')
})

<script setup>
import { computed, ref, watchEffect } from 'vue'
import OptionTag from '../components/OptionTag.vue'
import PnlSum from '../components/PnlSum.vue'
import PnlText from '../components/PnlText.vue'
import PriceLadder from '../components/PriceLadder.vue'
import { buyValue, CHARGES, chargesOf, grossOf, hasOddEntryPrice, isClosed, isRunning, pnlPercent, tradeYear } from '../utils/calculations.js'
import { clock, dayMonth, expiryText, heldFor, inr, percent, rs } from '../utils/formatters.js'
import { useJournal } from '../stores/journal.js'

const props = defineProps({ id: { type: String, required: true } })
const journal = useJournal()

const trade = computed(() => journal.trades.find((t) => t.id === props.id))
// A link to a trade from another year moves the whole app to that year.
watchEffect(() => { if (trade.value) journal.year = tradeYear(trade.value) })

const position = computed(() => journal.yearTrades.findIndex((t) => t.id === props.id))
const neighbour = (step) => journal.yearTrades[position.value + step]
const running = computed(() => isRunning(trade.value))
const entry = computed(() => trade.value.indicators_at_entry ?? {})
const greeks = computed(() => trade.value.greeks_at_entry ?? {})
const recorded = (value, text) => (value == null ? 'Not recorded' : text)
const reasons = computed(() => [
  ['Supertrend', entry.value.bull_trend ? 'Bullish' : entry.value.bear_trend ? 'Bearish' : recorded(entry.value.bull_trend, 'None')],
  ['RSI', recorded(entry.value.rsi, `${entry.value.rsi?.toFixed(1)} (${trade.value.option_type === 'CE' ? 'call rule: above 70' : 'put rule: below 30'})`)],
  ['Delta', recorded(greeks.value.delta, greeks.value.delta)],
  ['Implied volatility', recorded(greeks.value.iv, `${greeks.value.iv}%`)],
  ['Time to expiry', recorded(greeks.value.time_to_expiry_days, `${greeks.value.time_to_expiry_days} days`)],
])
const chargeSource = computed(() => ({ kite_contract_note: 'From the contract note.', manual: 'Entered by hand.' })[trade.value.charges?.source] ?? 'Source not recorded.')

const note = ref(trade.value?.note ?? '')
const saving = ref(false)
const noteError = ref('')
async function saveNote() {
  saving.value = true
  noteError.value = ''
  try {
    await journal.save(props.id, { note: note.value.trim() })
    journal.showToast('Note saved')
  } catch (e) {
    noteError.value = `Note not saved. ${e.message}`
  }
  saving.value = false
}
</script>

<template>
  <main v-if="!trade" class="in">
    <section><h2>Trade not found</h2><p style="margin: 8px 0 16px">It may have been removed from Firestore.</p><RouterLink class="btn" :to="{ name: 'trades' }">All trades</RouterLink></section>
  </main>
  <template v-else>
    <div class="in lead">
      <div class="bar" style="margin: 0">
        <RouterLink class="ghost" :to="{ name: 'trades' }">All trades</RouterLink>
        <span style="flex: 1"></span>
        <button class="ghost" :disabled="!neighbour(-1)" @click="$router.push({ name: 'trade', params: { id: neighbour(-1).id } })">Previous</button>
        <button class="ghost" :disabled="!neighbour(1)" @click="$router.push({ name: 'trade', params: { id: neighbour(1).id } })">Next</button>
      </div>
      <div class="title">
        <div>
          <h1>Nifty {{ trade.strike }} <OptionTag :type="trade.option_type" /></h1>
          <p class="dim">{{ dayMonth(trade.entry_time) }} {{ tradeYear(trade) }}{{ trade.symbol ? `, ${expiryText(trade.symbol)}` : '' }}. {{ trade.live_trade ? 'Live' : 'Paper' }} trade, {{ trade.lot_size }} qty.{{ trade.source === 'manual' ? ' Added by hand.' : '' }}</p>
        </div>
        <RouterLink v-if="isClosed(trade)" class="ghost" :to="{ name: 'edit', params: { id } }">Edit trade</RouterLink>
      </div>
      <PnlSum v-if="isClosed(trade)" :gross="grossOf(trade)" :charges="chargesOf(trade)" :net="trade.pnl" />
      <p v-else-if="running"><b>Still open.</b> The engine records the exit when it closes this trade. If it doesn't, you can add the exit here from tomorrow.</p>
      <div v-else class="alert">
        <p><b>No exit recorded.</b> Firestore still marks this trade open, so it has no P&amp;L. Check the contract note for the exit price.</p>
        <RouterLink class="btn" :to="{ name: 'edit', params: { id } }">Add exit</RouterLink>
      </div>
      <div v-if="hasOddEntryPrice(trade)" class="alert">
        <p><b>The entry price looks wrong.</b> {{ rs(trade.entry_price) }} is close to the Nifty level, not an option premium, so the P&amp;L is wrong too. Check the contract note.</p>
      </div>
    </div>

    <main class="in">
      <div class="det">
        <div class="col">
          <section><h2>Where Nifty was at entry</h2><PriceLadder :trade="trade" /></section>
          <section>
            <h2>Why it entered</h2>
            <table><tbody><tr v-for="[label, value] in reasons" :key="label"><td class="dim">{{ label }}</td><td class="r num">{{ value }}</td></tr></tbody></table>
          </section>
        </div>
        <div class="col">
          <section>
            <h2>Entry and exit</h2>
            <table>
              <tbody>
                <tr><td class="dim">Entry, {{ clock(trade.entry_time) }}</td><td class="r num">{{ rs(trade.entry_price) }}</td></tr>
                <tr>
                  <td class="dim">Exit{{ trade.exit_time ? `, ${clock(trade.exit_time)}` : '' }}</td>
                  <td class="r num"><template v-if="trade.exit_price != null">{{ rs(trade.exit_price) }}</template><span v-else :class="running ? 'dim' : 'warn'">{{ running ? 'Still open' : 'Not recorded' }}</span></td>
                </tr>
                <template v-if="isClosed(trade)">
                  <tr v-if="trade.exit_price != null"><td class="dim">Points</td><td class="r num">{{ rs(trade.exit_price - trade.entry_price, 2, true).replace('₹', '') }}</td></tr>
                  <tr><td class="dim">P&amp;L %, net on buy value</td><td class="r num">{{ pnlPercent(trade) == null ? '–' : percent(pnlPercent(trade)) }}</td></tr>
                  <tr v-if="trade.exit_time"><td class="dim">Held</td><td class="r num">{{ heldFor(trade) }}</td></tr>
                  <tr><td class="dim">Exit reason</td><td class="r">{{ trade.exit_reason || 'Not recorded' }}</td></tr>
                </template>
                <tr><td class="dim">Buy value ({{ inr(trade.entry_price) }} × {{ trade.lot_size }})</td><td class="r num">{{ rs(buyValue(trade)) }}</td></tr>
              </tbody>
            </table>
          </section>
          <section v-if="trade.charges">
            <h2>Charges</h2>
            <table>
              <tbody>
                <tr v-for="[key, label] in CHARGES" :key="key"><td class="dim">{{ label }}</td><td class="r num">{{ trade.charges[key] == null ? '–' : rs(trade.charges[key]) }}</td></tr>
                <tr class="total"><td>Total</td><td class="r num">{{ rs(chargesOf(trade)) }}</td></tr>
              </tbody>
            </table>
            <p class="dim sm" style="margin-top: 8px">{{ chargeSource }}</p>
          </section>
          <section>
            <form @submit.prevent="saveNote">
              <h2><label for="note">Note</label></h2>
              <textarea id="note" v-model="note" placeholder="What went well, what to change next time"></textarea>
              <p v-if="noteError" class="err" role="alert" style="margin-bottom: 10px">{{ noteError }}</p>
              <button class="btn" :disabled="saving">{{ saving ? 'Saving…' : 'Save note' }}</button>
            </form>
          </section>
        </div>
      </div>
    </main>
  </template>
</template>

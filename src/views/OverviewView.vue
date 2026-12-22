<script setup>
import { computed } from 'vue'
import OptionTag from '../components/OptionTag.vue'
import PnlChart from '../components/PnlChart.vue'
import PnlText from '../components/PnlText.vue'
import { groupBy, summarize, tradeMonth } from '../utils/calculations.js'
import { clock, count, MONTHS, rs } from '../utils/formatters.js'
import { useJournal } from '../stores/journal.js'

const journal = useJournal()
const total = computed(() => summarize(journal.closed))
const net = computed(() => rs(total.value.net, 2, true).split('.'))
const months = computed(() => [
  ...groupBy(journal.closed, tradeMonth).map(([month, list]) => ({ month, ...summarize(list) })),
  { ...total.value },
])
const missing = computed(() => journal.missingExits.length)
</script>

<template>
  <div class="in lead">
    <h1 :class="{ hidden: journal.yearTrades.length }">{{ journal.yearTrades.length ? `Overview ${journal.year}` : 'No trades yet' }}</h1>
    <p v-if="!journal.yearTrades.length" class="dim">Trades appear here as soon as the engine records one.</p>
    <template v-else>
      <div class="hero">
        <div class="tot">
          <span>Net P&amp;L {{ journal.year }}</span>
          <b :class="total.net < 0 ? 'down' : 'up'">{{ net[0] }}<small>.{{ net[1] }}</small></b>
          <p>{{ rs(total.gross, 2, true) }} gross, less {{ rs(total.charges) }} in charges</p>
          <p class="dim">{{ total.wins }} won, {{ total.losses }} lost</p>
        </div>
        <div v-if="journal.running.length" class="positions">
          <RouterLink v-for="t in journal.running" :key="t.id" class="position" :to="{ name: 'trade', params: { id: t.id } }">
            <span class="open">Open position</span>
            <span class="contract">Nifty {{ t.strike }} <OptionTag :type="t.option_type" /></span>
            <span>Since {{ clock(t.entry_time) }}, {{ t.lot_size }} qty{{ t.live_trade ? '' : ', paper' }}</span>
            <span class="dim sm">Not in the total until it closes</span>
          </RouterLink>
        </div>
      </div>
      <PnlChart :trades="journal.yearTrades" :label="`Running net P&L for ${journal.year}`" />
    </template>
  </div>

  <main class="in">
    <section v-if="missing" class="fix">
      <p>
        <b>{{ count(missing, 'trade') }} {{ missing === 1 ? 'has' : 'have' }} no exit recorded.</b>
        {{ missing === 1 ? 'It is' : 'They are' }} left out of every total until you add {{ missing === 1 ? 'it' : 'them' }}.
      </p>
      <RouterLink class="btn" :to="{ name: 'trades', query: { result: 'No exit' } }">Add missing {{ missing === 1 ? 'exit' : 'exits' }}</RouterLink>
    </section>

    <section v-if="journal.closed.length">
      <h2>Month by month</h2>
      <div class="scroll" tabindex="0" role="region" aria-label="Monthly performance breakdown">
        <table class="wide">
          <thead>
            <tr><th>Month</th><th>Net P&amp;L</th><th>Trades</th><th>Won / lost</th><th>Win rate</th><th>Average</th><th>Reward to risk</th><th>Gross P&amp;L</th><th>Charges</th></tr>
          </thead>
          <tbody>
            <tr v-for="m in months" :key="m.month ?? 'total'" :class="{ total: !m.month }">
              <td>
                <RouterLink v-if="m.month" class="mlink" :to="{ name: 'calendar', query: { month: m.month } }">{{ MONTHS[m.month - 1] }}</RouterLink>
                <template v-else>Total {{ journal.year }}</template>
              </td>
              <td><PnlText :value="m.net" /></td>
              <td class="num">{{ m.trades }}</td>
              <td class="num">{{ m.wins }} / {{ m.losses }}</td>
              <td class="num">{{ m.winRate.toFixed(1) }}%</td>
              <td><PnlText :value="m.average" /></td>
              <td class="num">{{ m.rewardToRisk?.toFixed(2) ?? '–' }}</td>
              <td class="num">{{ rs(m.gross, 2, true) }}</td>
              <td class="num">{{ rs(m.charges) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

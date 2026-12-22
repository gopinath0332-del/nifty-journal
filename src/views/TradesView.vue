<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OptionTag from '../components/OptionTag.vue'
import PnlText from '../components/PnlText.vue'
import { isClosed, isRunning, pnlPercent, summarize, tradeDate } from '../utils/calculations.js'
import { clock, count, dayMonth, percent } from '../utils/formatters.js'
import { useJournal } from '../stores/journal.js'

const journal = useJournal()
const route = useRoute()
const router = useRouter()

const FILTERS = [
  { key: 'type', label: 'Option type', options: { All: () => true, CE: (t) => t.option_type === 'CE', PE: (t) => t.option_type === 'PE' } },
  { key: 'result', label: 'Result', options: { All: () => true, Wins: (t) => t.pnl > 0, Losses: (t) => t.pnl < 0, 'No exit': (t) => !isClosed(t) } },
]
// The address holds the filters, so Back returns to the same list.
const picked = (filter) => (Object.hasOwn(filter.options, route.query[filter.key] ?? '') ? route.query[filter.key] : 'All')
const pick = (filter, option) => router.replace({ query: { ...route.query, [filter.key]: option === 'All' ? undefined : option } })
const day = computed(() => (/^\d{4}-\d\d-\d\d$/.test(route.query.day) ? route.query.day : null))

const trades = computed(() =>
  journal.yearTrades
    .filter((t) => (!day.value || tradeDate(t) === day.value) && FILTERS.every((f) => f.options[picked(f)](t)))
    .reverse(),
)
const closed = computed(() => trades.value.filter(isClosed))
</script>

<template>
  <div class="in lead">
    <div class="bar" style="margin: 0">
      <h1>Trades {{ day ? dayMonth(day) : '' }} {{ journal.year }}</h1>
      <button v-if="day" class="ghost" @click="router.replace({ query: { ...route.query, day: undefined } })">Show all days</button>
      <RouterLink class="btn" :to="{ name: 'new' }">Add trade</RouterLink>
      <div v-for="filter in FILTERS" :key="filter.key" class="seg" role="group" :aria-label="filter.label">
        <button v-for="option in Object.keys(filter.options)" :key="option" :aria-pressed="picked(filter) === option" @click="pick(filter, option)">{{ option }}</button>
      </div>
    </div>
  </div>

  <main class="in">
    <section>
      <template v-if="trades.length">
        <p class="dim" style="margin-bottom: 8px">
          {{ count(trades.length, 'trade') }}.
          <template v-if="closed.length">Net P&amp;L on {{ closed.length }} closed: <span style="font-size: 20px; margin-left: 4px"><PnlText :value="summarize(closed).net" /></span></template>
        </p>
        <div class="row h" aria-hidden="true"><span>Date</span><span>Contract</span><span>Time</span><span>Exit reason</span><span class="r">P&amp;L %</span><span>Net P&amp;L</span></div>
        <RouterLink v-for="t in trades" :key="t.id" class="row" :to="{ name: 'trade', params: { id: t.id } }">
          <span class="num dim">{{ dayMonth(t.entry_time) }}</span>
          <span class="num"><span class="strike">{{ t.strike }}</span> <OptionTag :type="t.option_type" /></span>
          <span class="num dim">{{ clock(t.entry_time) }} to {{ clock(t.exit_time) || (isRunning(t) ? 'now' : '?') }}</span>
          <span class="dim">{{ t.exit_reason || (isRunning(t) ? 'Still open' : 'Not recorded') }}</span>
          <span class="num r" :class="pnlPercent(t) == null ? 'dim' : t.pnl < 0 ? 'down' : 'up'">{{ pnlPercent(t) == null ? '–' : percent(pnlPercent(t)) }}</span>
          <span><PnlText v-if="isClosed(t)" :value="t.pnl" /><span v-else-if="isRunning(t)" class="open">Open</span><span v-else class="warn">No exit</span></span>
        </RouterLink>
      </template>
      <p v-else-if="!journal.yearTrades.length">No trades yet. They appear here as soon as the engine records one.</p>
      <template v-else>
        <p style="margin-bottom: 12px">No trades match these filters.</p>
        <button class="btn" @click="router.replace({ query: {} })">Clear filters</button>
      </template>
    </section>
  </main>
</template>

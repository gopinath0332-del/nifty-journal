<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PnlText from '../components/PnlText.vue'
import { byDay, calendarWeeks, isClosed, isRunning, summarize, tradeMonth } from '../utils/calculations.js'
import { count, dayMonth, MONTHS, rs, rsShort } from '../utils/formatters.js'
import { useJournal } from '../stores/journal.js'

const journal = useJournal()
const route = useRoute()

const month = computed(() => {
  const asked = Number(route.query.month)
  if (Number.isInteger(asked) && asked >= 1 && asked <= 12) return asked
  return journal.yearTrades.length ? tradeMonth(journal.yearTrades.at(-1)) : 1
})
const trades = computed(() => journal.yearTrades.filter((t) => tradeMonth(t) === month.value))
const net = computed(() => summarize(trades.value.filter(isClosed)).net)
const calendar = computed(() => calendarWeeks(+journal.year, month.value, trades.value))
const biggest = computed(() => Math.max(1, ...byDay(journal.closed).map((d) => Math.abs(d.net))))
const names = computed(() => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].slice(0, calendar.value.columns))

const tone = (day) => (day.open.length ? (day.open.every((t) => isRunning(t)) ? 'running' : 'miss') : day.net < 0 ? 'loss' : 'win')
const openText = (day) => {
  const word = tone(day) === 'running' ? 'Open' : 'No exit'
  return day.net == null ? word : `${day.open.length} ${word.toLowerCase()}`
}
const describe = (day) =>
  [dayMonth(day.date), day.net != null && rs(day.net, 2, true), day.open.length && openText(day)].filter(Boolean).join(', ') + `. Open ${count(day.trades.length, 'trade')}`
const target = (day) =>
  day.trades.length === 1 ? { name: 'trade', params: { id: day.trades[0].id } } : { name: 'trades', query: { day: day.date } }
</script>

<template>
  <div class="in lead">
    <div class="bar" style="margin: 0">
      <h1>{{ MONTHS[month - 1] }} {{ journal.year }}</h1>
      <button class="ghost" aria-label="Previous month" :disabled="month === 1" @click="$router.replace({ query: { month: month - 1 } })">‹</button>
      <button class="ghost" aria-label="Next month" :disabled="month === 12" @click="$router.replace({ query: { month: month + 1 } })">›</button>
    </div>
    <div class="sum">
      <div class="net"><span class="dim sm">Net P&amp;L</span><span class="v"><PnlText v-if="trades.some(isClosed)" :value="net" /><template v-else>₹0.00</template></span></div>
    </div>
  </div>

  <main class="in">
    <div class="cal" :class="{ full7: calendar.columns === 7 }" :style="{ '--days': calendar.columns }">
      <div v-for="name in names" :key="name" class="dow">{{ name }}</div>
      <div class="dow wkc">Week</div>
      <template v-for="week in calendar.weeks" :key="week.days[0].date">
        <template v-for="day in week.days" :key="day.date">
          <RouterLink v-if="day.trades.length" class="day" :class="tone(day)" :to="target(day)" :aria-label="describe(day)" :style="{ '--k': `${16 + (Math.abs(day.net ?? 0) / biggest) * 30}%` }">
            <span class="dim">{{ +day.date.slice(8) }}</span>
            <span class="p">
              <template v-if="day.net != null"><span class="full"><PnlText :value="day.net" /></span><span class="short">{{ rsShort(day.net) }}</span></template>
              <span v-if="day.open.length" :class="{ warn: tone(day) === 'miss' }" style="display: block">{{ openText(day) }}</span>
            </span>
          </RouterLink>
          <div v-else class="day" :class="{ out: !day.inMonth }">{{ day.inMonth ? +day.date.slice(8) : dayMonth(day.date) }}</div>
        </template>
        <div class="day wk wkc"><span v-if="week.net != null" class="p" style="margin: 0"><PnlText :value="week.net" /></span></div>
      </template>
    </div>
  </main>
</template>

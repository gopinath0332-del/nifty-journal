<script setup>
import { computed, ref } from 'vue'
import DivergingBar from '../components/DivergingBar.vue'
import PnlChart from '../components/PnlChart.vue'
import PnlText from '../components/PnlText.vue'
import { chargeLines, entryHour, exitKind, groupBy, isExpiryDay, performance, slippage, SLIPPAGE_POINTS, STARTING_CAPITAL, strategyOf, sum, summarize, tradeMonth, weekdayOf } from '../utils/calculations.js'
import { count, dayMonth, MONTHS, rs, WEEKDAYS } from '../utils/formatters.js'
import { useJournal } from '../stores/journal.js'

const journal = useJournal()
const closed = computed(() => journal.closed)
const months = computed(() => [...new Set(closed.value.map(tradeMonth))])
const pickedMonth = ref(null)
const month = computed({
  get: () => (months.value.includes(pickedMonth.value) ? pickedMonth.value : months.value.at(-1)),
  set: (value) => { pickedMonth.value = value },
})
const total = computed(() => summarize(closed.value))
const perf = computed(() => performance(closed.value, journal.startEquity))
const slip = computed(() => slippage(closed.value))
const ratio = (value) => value?.toFixed(2) ?? '–'

const swings = computed(() => {
  const { best, worst, drawdown } = perf.value
  return [
    ['Best day', best.net, dayMonth(best.date)],
    ['Average win', total.value.avgWin, count(total.value.wins, 'trade')],
    ['Average loss', total.value.avgLoss, count(total.value.losses, 'trade')],
    ['Worst day', worst.net, dayMonth(worst.date)],
    ['Max drawdown', drawdown.amount ? -drawdown.amount : null, `${drawdown.percent.toFixed(2)}% of peak`],
  ].filter(([, value]) => value != null)
})
const biggestSwing = computed(() => Math.max(...swings.value.map(([, value]) => Math.abs(value))))

const facts = computed(() => [
  ['Profit factor', ratio(total.value.profitFactor), `Won ${rs(total.value.won, 0)}, lost ${rs(total.value.lost, 0)}`],
  ['Sharpe ratio', ratio(perf.value.sharpe), perf.value.days < 30 ? `Only ${count(perf.value.days, 'day')} traded, too few to rely on` : 'Yearly, from daily P&L'],
  ['Longest winning streak', perf.value.winStreak, 'Trades in a row'],
  ['Longest losing streak', perf.value.lossStreak, 'Trades in a row'],
  [`Slippage, ${slip.value.kind}`, rs(slip.value.amount, 0), slip.value.kind === 'partly measured' ? `${slip.value.measured} of ${closed.value.length} trades measured` : 'Already in your P&L'],
])

const sides = computed(() => ['CE', 'PE'].map((type) => summarize(closed.value.filter((t) => t.option_type === type))))
const exits = computed(() => groupBy(closed.value, exitKind).map(([name, list]) => ({ name, ...summarize(list) })))
const biggestExit = computed(() => Math.max(...exits.value.map((e) => Math.abs(e.net))))
const strategies = computed(() => {
  const row = (name, list) => ({ name, ...summarize(list), drawdown: performance(list, journal.startEquity).drawdown })
  const rows = groupBy(closed.value, strategyOf).map(([name, list]) => row(name, list)).sort((a, b) => b.net - a.net)
  return rows.length > 1 ? [...rows, { ...row('All strategies', closed.value), isTotal: true }] : rows
})

// Rows in a fixed order: by weekday, by hour, expiry day first.
const rowsBy = (keyOf, nameOf) => groupBy(closed.value, keyOf).sort(([a], [b]) => a - b).map(([key, list]) => ({ name: nameOf(key), ...summarize(list) }))
const pad = (h) => String(h).padStart(2, '0')
const timing = computed(() => [
  ['By weekday', 'Day', rowsBy(weekdayOf, (d) => WEEKDAYS[d])],
  ['By entry time', 'Entered', rowsBy(entryHour, (h) => `${pad(h)}:00 – ${pad(h + 1)}:00`)],
  ['Expiry day against other days', 'Day', rowsBy((t) => ({ true: 0, false: 1, null: 2 })[isExpiryDay(t)], (k) => ['Expiry day', 'Other days', 'Not known'][k])],
])

const SHADES = [100, 78, 58, 42, 28, 16]
const lines = computed(() => chargeLines(closed.value).map((line, i) => ({ ...line, shade: { '--k': `${SHADES[i]}%`, '--f': line.amount } })))
const linesDiffer = computed(() => Math.abs(sum(lines.value, (l) => l.amount) - total.value.charges) > 0.004)
const slipRule = computed(() => ({
  estimated: `${SLIPPAGE_POINTS} point per trade, as in the backtest`,
  measured: 'Price paid against the quote before each order',
  'partly measured': `Measured where quotes were saved, otherwise ${SLIPPAGE_POINTS} point`,
})[slip.value.kind])
</script>

<template>
  <div v-if="!closed.length" class="in lead">
    <h1>Analysis {{ journal.year }}</h1>
    <p class="dim">No closed trades in {{ journal.year }}. The numbers appear after the first one closes.</p>
  </div>
  <template v-else>
    <div class="in lead">
      <div class="bar" style="margin: 0">
        <h1>{{ MONTHS[month - 1] }} {{ journal.year }}</h1>
        <select v-model="month" aria-label="Month for the curve"><option v-for="m in months" :key="m" :value="m">{{ MONTHS[m - 1] }}</option></select>
      </div>
      <PnlChart :key="month" :trades="journal.yearTrades.filter((t) => tradeMonth(t) === month)" :label="`Running net P&L for ${MONTHS[month - 1]}`" />
    </div>

    <main class="in">
      <p class="dim" style="margin: 8px 0 -8px">Everything below covers all of {{ journal.year }}{{ journal.strategy ? `, ${journal.strategy} only` : '' }}.</p>
      <div class="two">
        <section>
          <h2>Best, worst and average</h2>
          <div class="range">
            <div v-for="[label, value, detail] in swings" :key="label"><span>{{ label }}<small>{{ detail }}</small></span><DivergingBar :value="value" :max="biggestSwing" /><PnlText :value="value" :decimals="0" /></div>
          </div>
          <p class="dim sm" style="margin-top: 16px">
            <template v-if="perf.drawdown.amount">Drawdown ran from {{ perf.drawdown.from ? dayMonth(perf.drawdown.from) : 'the start' }} to {{ dayMonth(perf.drawdown.to) }}. </template>
            The % assumes {{ rs(STARTING_CAPITAL, 0) }} starting capital, from the engine settings.
          </p>
        </section>
        <section>
          <h2>Ratios and streaks</h2>
          <dl class="facts"><div v-for="[label, value, detail] in facts" :key="label"><dt>{{ label }}<small>{{ detail }}</small></dt><dd>{{ value }}</dd></div></dl>
        </section>
      </div>

      <div class="two">
        <section>
          <h2>Calls against puts</h2>
          <table class="chain">
            <thead><tr><th><b>CE</b></th><th></th><th><b>PE</b></th></tr></thead>
            <tbody>
              <tr><td><PnlText v-if="sides[0].trades" :value="sides[0].net" /><template v-else>–</template></td><td>Net P&amp;L</td><td><PnlText v-if="sides[1].trades" :value="sides[1].net" /><template v-else>–</template></td></tr>
              <tr><td>{{ sides[0].trades }}</td><td>Trades</td><td>{{ sides[1].trades }}</td></tr>
              <tr><td>{{ sides[0].wins }}</td><td>Won</td><td>{{ sides[1].wins }}</td></tr>
              <tr><td>{{ sides[0].trades ? `${sides[0].winRate.toFixed(1)}%` : '–' }}</td><td>Win rate</td><td>{{ sides[1].trades ? `${sides[1].winRate.toFixed(1)}%` : '–' }}</td></tr>
              <tr><td><PnlText v-if="sides[0].trades" :value="sides[0].average" /><template v-else>–</template></td><td>Average</td><td><PnlText v-if="sides[1].trades" :value="sides[1].average" /><template v-else>–</template></td></tr>
            </tbody>
          </table>
        </section>
        <section>
          <h2>How trades ended</h2>
          <table>
            <thead><tr><th>Exit</th><th class="r">Won</th><th></th><th class="r">Net P&amp;L</th></tr></thead>
            <tbody><tr v-for="e in exits" :key="e.name"><td>{{ e.name }}</td><td class="r num">{{ e.wins }} of {{ e.trades }}</td><td style="padding-left: 16px"><DivergingBar :value="e.net" :max="biggestExit" /></td><td class="r"><PnlText :value="e.net" /></td></tr></tbody>
          </table>
        </section>
      </div>

      <div class="two">
        <section v-for="[title, column, rows] in timing" :key="title" :style="title.startsWith('Expiry') && { gridColumn: '1 / -1' }">
          <h2>{{ title }}</h2>
          <table>
            <thead><tr><th>{{ column }}</th><th class="r">Won</th><th class="r">Win rate</th><th class="r">Net P&amp;L</th></tr></thead>
            <tbody><tr v-for="r in rows" :key="r.name"><td>{{ r.name }}</td><td class="r num">{{ r.wins }} of {{ r.trades }}</td><td class="r num">{{ r.winRate.toFixed(1) }}%</td><td class="r"><PnlText :value="r.net" /></td></tr></tbody>
          </table>
          <p v-if="title.startsWith('Expiry')" class="dim sm" style="margin-top: 12px">Weekly contracts show their expiry date. For monthly ones this uses the time to expiry the engine saved, so trades added by hand can be not known.</p>
        </section>
      </div>

      <section>
        <h2>By strategy</h2>
        <div class="scroll" tabindex="0" role="region" aria-label="Strategy breakdown">
          <table class="wide">
            <thead><tr><th>Strategy</th><th>Net P&amp;L</th><th>Closed trades</th><th>Won / lost</th><th>Win rate</th><th>Average P&amp;L</th><th>Profit factor</th><th>Max drawdown</th><th>Charges</th></tr></thead>
            <tbody>
              <tr v-for="s in strategies" :key="s.name" :class="{ total: s.isTotal }">
                <td>{{ s.name }}</td><td><PnlText :value="s.net" /></td><td class="num">{{ s.trades }}</td><td class="num">{{ s.wins }} / {{ s.losses }}</td><td class="num">{{ s.winRate.toFixed(1) }}%</td>
                <td><PnlText :value="s.average" /></td><td class="num">{{ ratio(s.profitFactor) }}</td>
                <td class="num">{{ s.drawdown.amount ? `${rs(-s.drawdown.amount)} (${s.drawdown.percent.toFixed(2)}%)` : '–' }}</td><td class="num">{{ rs(s.charges) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Where {{ rs(total.charges) }} in charges went</h2>
        <div class="stack" aria-hidden="true"><i v-for="l in lines" :key="l.key" :style="l.shade" :title="`${l.label}: ${rs(l.amount)}`"></i></div>
        <div class="scroll" tabindex="0" role="region" aria-label="Charges breakdown">
          <table class="wide" style="min-width: 680px">
            <thead><tr><th>Charge</th><th class="l">Rule</th><th>Total</th><th>Per trade</th><th>Share</th></tr></thead>
            <tbody>
              <tr v-for="l in lines" :key="l.key"><td><span class="sw" :style="l.shade"></span>{{ l.label }}</td><td class="l">{{ l.rule }}</td><td class="num">{{ rs(l.amount) }}</td><td class="num">{{ rs(l.amount / closed.length) }}</td><td class="num">{{ total.charges ? `${((l.amount / total.charges) * 100).toFixed(1)}%` : '–' }}</td></tr>
              <tr class="total"><td>Total charges</td><td></td><td class="num">{{ rs(total.charges) }}</td><td class="num">{{ rs(total.charges / closed.length) }}</td><td class="num">100%</td></tr>
              <tr><td>Slippage, {{ slip.kind }}</td><td class="l">{{ slipRule }}</td><td class="num">{{ rs(slip.amount) }}</td><td class="num">{{ rs(slip.amount / closed.length) }}</td><td>–</td></tr>
            </tbody>
          </table>
        </div>
        <p class="dim sm" style="margin-top: 8px">Slippage is already in your entry and exit prices, so it is not deducted again.<template v-if="linesDiffer"> Total charges is the recorded total; the lines above are rounded, so they can differ by a few paise.</template></p>
      </section>
    </main>
  </template>
</template>

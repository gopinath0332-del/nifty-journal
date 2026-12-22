<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { isClosed, isRunning, round2, tradeDate } from '../utils/calculations.js'
import { contract, dayMonth, rs } from '../utils/formatters.js'

const props = defineProps({ trades: { type: Array, required: true }, label: { type: String, required: true } })
const router = useRouter()
const gradient = useId()
const box = ref()
const width = ref(0)
const hovered = ref(null)
const observer = new ResizeObserver(([entry]) => { width.value = Math.round(entry.contentRect.width) })
onMounted(() => observer.observe(box.value))
onBeforeUnmount(() => observer.disconnect())

const MANY = 40 // beyond this, dots would merge into the line
const openLabel = (t) => (isRunning(t) ? 'Open' : 'No exit')

const plot = computed(() => {
  const list = props.trades
  if (!width.value || !list.length) return null
  const small = width.value < 560
  const w = width.value, h = small ? 220 : 290
  const axis = small ? 84 : 92 // fits a lakh-size value
  const right = w - axis, top = 34, bottom = h - 34

  let running = 0
  const step = right / list.length
  const points = list.map((trade, i) => ({ trade, x: step * (i + 0.5), total: (running = round2(running + (trade.pnl ?? 0))) }))
  const values = [0, ...points.map((p) => p.total)]
  const raw = (Math.max(...values) - Math.min(...values)) / 3 || 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const tick = [1, 2, 2.5, 5, 10].find((k) => k * power >= raw) * power
  const low = Math.floor(Math.min(...values) / tick)
  const high = Math.max(Math.ceil(Math.max(...values) / tick), low + 1)
  const y = (value) => top + ((high * tick - value) / ((high - low) * tick)) * (bottom - top)
  const end = y(running)

  const ticks = []
  for (let k = low; k <= high; k++) ticks.push({ value: k * tick, y: y(k * tick), zero: k === 0, showText: Math.abs(y(k * tick) - end) >= 24 })

  let line = `M0 ${y(0)}`
  let previous = { x: 0, y: y(0) }
  for (const p of points) {
    p.y = y(p.total)
    const middle = (previous.x + p.x) / 2
    line += `C${middle} ${previous.y} ${middle} ${p.y} ${p.x} ${p.y}`
    previous = p
  }

  let lastLabel = Infinity
  for (const p of [...points].reverse()) {
    const { trade } = p
    p.color = isRunning(trade) ? 'accent' : !isClosed(trade) ? 'dot' : trade.pnl < 0 ? 'downf' : 'upf'
    p.valueText = isClosed(trade) ? rs(trade.pnl, 0, true) : openLabel(trade)
    p.valueY = trade.pnl < 0 ? p.y + 28 : p.y - 18
    p.labelX = Math.max(p.x, 22)
    if (lastLabel - p.labelX > (small ? 50 : 62)) {
      p.dateText = dayMonth(tradeDate(trade))
      lastLabel = p.labelX
    }
  }
  return { w, h, axis, right, step, points, ticks, line, area: `${line}V${y(0)}H0Z`, end, total: running, radius: small ? 7 : 9, showValues: step > 84, dots: list.length <= MANY }
})

const tip = computed(() => {
  const p = hovered.value != null && plot.value?.points[hovered.value]
  if (!p) return null
  const { trade } = p
  const result = isClosed(trade) ? rs(trade.pnl, 2, true) : isRunning(trade) ? 'still open' : 'no exit recorded'
  return {
    text: `${dayMonth(trade.entry_time)}, ${contract(trade)}: ${result}`,
    style: { left: `${Math.min(Math.max(p.x, 120), plot.value.w - 120)}px`, top: `${p.y < 90 ? p.y + 40 : p.y - 76}px` },
  }
})
</script>

<template>
  <div ref="box" class="plot">
    <p v-if="!trades.some(isClosed)" class="dim">No closed trades in this period.</p>
    <svg v-else-if="plot" :viewBox="`0 0 ${plot.w} ${plot.h}`" width="100%" role="img" :aria-label="`${label}, ending at ${rs(plot.total, 2, true)}`">
      <defs>
        <linearGradient :id="gradient" x1="0" x2="0" y1="0" y2="1">
          <stop stop-color="var(--card)" stop-opacity=".75" />
          <stop offset="1" stop-color="var(--card)" stop-opacity=".1" />
        </linearGradient>
      </defs>
      <g v-for="t in plot.ticks" :key="t.value">
        <line x1="0" :x2="plot.right" :y1="t.y" :y2="t.y" stroke="var(--ink)" :opacity="t.zero ? 0.35 : 0.1" />
        <text v-if="t.showText" :x="plot.w" :y="t.y + 5" text-anchor="end">{{ rs(t.value, 0) }}</text>
      </g>
      <path :d="plot.area" :fill="`url(#${gradient})`" />
      <path class="eq" pathLength="1" :d="plot.line" fill="none" stroke="var(--ink)" :stroke-width="plot.dots ? 4 : 2.5" stroke-linecap="round" stroke-linejoin="round" />
      <rect :x="plot.right" :y="plot.end - 15" :width="plot.axis" height="30" rx="15" fill="var(--ink)" />
      <text :x="plot.right + plot.axis / 2" :y="plot.end + 5" text-anchor="middle" class="tagt">{{ rs(plot.total, 0) }}</text>
      <g
        v-for="(p, i) in plot.points" :key="p.trade.id" style="cursor: pointer"
        @pointerenter="hovered = i" @pointerleave="hovered = null" @click="router.push({ name: 'trade', params: { id: p.trade.id } })"
      >
        <rect :x="p.x - plot.step / 2" y="0" :width="plot.step" :height="plot.h" fill="transparent" />
        <circle v-if="plot.dots || hovered === i" :cx="p.x" :cy="p.y" :r="plot.radius" :fill="`var(--${p.color})`" stroke="var(--card)" stroke-width="3" />
        <text v-if="plot.showValues" :x="p.x" :y="p.valueY" text-anchor="middle" class="k">{{ p.valueText }}</text>
        <text v-if="p.dateText" :x="p.labelX" :y="plot.h - 4" text-anchor="middle">{{ p.dateText }}</text>
      </g>
    </svg>
    <div v-if="tip" class="tip" :style="tip.style">{{ tip.text }}</div>
  </div>
  <p v-if="trades.some(isClosed) && trades.length <= MANY" class="dim sm">
    Each dot is a trade.<template v-if="trades.some((t) => isRunning(t))"> Blue is still open.</template><template v-if="trades.some((t) => !isClosed(t) && !isRunning(t))"> Yellow has no exit recorded.</template><template v-if="!trades.every(isClosed)"> The line stays flat there.</template>
  </p>
</template>

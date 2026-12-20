<script setup>
import { computed } from 'vue'
import { inr } from '../utils/formatters.js'

const props = defineProps({ trade: { type: Object, required: true } })
const HEIGHT = 264, GAP = 28

const ladder = computed(() => {
  const i = props.trade.indicators_at_entry ?? {}
  const rows = [
    ['R1 pivot', i.r1], ['Upper Bollinger', i.upper_bb], ['Lower Bollinger', i.lower_bb],
    ['S1 pivot', i.s1], ['Strike', props.trade.strike], ['Nifty spot', props.trade.spot_price],
  ].filter(([, value]) => Number.isFinite(value)).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))
  if (rows.length < 2) return null
  const high = rows[0].value, span = high - rows.at(-1).value || 1
  const y = (value) => 16 + ((high - value) / span) * (HEIGHT - 32)
  rows.forEach((row, k) => {
    row.y = y(row.value)
    row.textY = k ? Math.max(row.y, rows[k - 1].textY + GAP) : row.y
  })
  // Labels pushed past the bottom move back up, keeping the gap.
  for (let k = rows.length - 1, limit = HEIGHT - 12; k >= 0; k--, limit -= GAP) rows[k].textY = Math.min(rows[k].textY, limit)
  const band = Number.isFinite(i.upper_bb) && Number.isFinite(i.lower_bb) ? { y: y(i.upper_bb), height: y(i.lower_bb) - y(i.upper_bb) } : null
  return { rows, band }
})
</script>

<template>
  <p v-if="!ladder" class="dim">Price levels were not recorded.</p>
  <template v-else>
    <p v-if="ladder.band" class="dim sm" style="margin-bottom: 8px">Shaded area is the Bollinger range.</p>
    <svg :viewBox="`0 0 380 ${HEIGHT}`" width="100%" style="max-width: 480px" role="img" :aria-label="ladder.rows.map((r) => `${r.label} ${inr(r.value)}`).join(', ')">
      <rect v-if="ladder.band" x="6" :y="ladder.band.y" width="28" :height="ladder.band.height" fill="var(--soft)" />
      <line x1="20" x2="20" y1="12" :y2="HEIGHT - 12" stroke="var(--line)" />
      <g v-for="row in ladder.rows" :key="row.label">
        <path :d="`M${row.label === 'Nifty spot' ? 20 : 10} ${row.y}H36L70 ${row.textY}H82`" fill="none" :stroke="row.label === 'Nifty spot' ? 'var(--accent)' : 'var(--line)'" :stroke-width="row.label === 'Nifty spot' ? 2 : 1" />
        <circle v-if="row.label === 'Nifty spot'" cx="20" :cy="row.y" r="6" fill="var(--accent)" stroke="var(--card)" stroke-width="2" />
        <text x="90" :y="row.textY + 5" :class="{ k: row.label === 'Nifty spot' }">{{ row.label }}</text>
        <text x="370" :y="row.textY + 5" text-anchor="end" :class="{ k: row.label === 'Nifty spot' }">{{ inr(row.value) }}</text>
      </g>
    </svg>
  </template>
</template>

<script setup>
import PnlText from './PnlText.vue'
import { rs } from '../utils/formatters.js'
defineProps({ gross: { type: Number, required: true }, charges: { type: Number, required: true }, net: { type: Number, required: true } })
</script>

<template>
  <div class="sum">
    <div><span class="dim sm">Gross P&amp;L</span><span class="v num">{{ rs(gross, 2, true) }}</span></div>
    <span class="op">−</span>
    <div><span class="dim sm">Charges</span><span class="v num">{{ rs(charges) }}</span></div>
    <span class="op">=</span>
    <div class="net"><span class="dim sm">Net P&amp;L</span><span class="v"><PnlText :value="net" /></span></div>
  </div>
</template>

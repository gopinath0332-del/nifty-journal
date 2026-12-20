<script setup>
import { rs } from '../utils/formatters.js'
defineProps({ value: { type: Number, required: true }, decimals: { type: Number, default: 2 } })
</script>

<template>
  <span class="num" :class="value < 0 ? 'down' : 'up'">{{ rs(value, decimals, true) }}</span>
</template>

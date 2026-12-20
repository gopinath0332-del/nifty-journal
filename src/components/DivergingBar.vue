<script setup>
defineProps({ value: { type: Number, required: true }, max: { type: Number, required: true } })
</script>

<template>
  <span class="dv" aria-hidden="true">
    <i :class="{ n: value < 0 }" :style="{ '--w': `${Math.min(50, (Math.abs(value) / (max || 1)) * 50)}%` }"></i>
  </span>
</template>

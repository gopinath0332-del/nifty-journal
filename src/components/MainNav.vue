<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
const links = [
  ['overview', 'Overview', 'M3 17l5-6 4 3 8-9M3 21h18'],
  ['calendar', 'Calendar', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'],
  ['trades', 'Trades', 'M4 6h16M4 12h16M4 18h10'],
  ['analysis', 'Analysis', 'M5 20V10M12 20V4M19 20v-7'],
]
const isCurrent = (name) => route.name === name || (name === 'trades' && ['trade', 'edit', 'new'].includes(route.name))
</script>

<template>
  <nav aria-label="Main">
    <RouterLink v-for="[name, label, icon] in links" :key="name" :to="{ name }" :class="{ current: isCurrent(name) }" :aria-current="isCurrent(name) ? 'page' : null">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg>{{ label }}
    </RouterLink>
  </nav>
</template>

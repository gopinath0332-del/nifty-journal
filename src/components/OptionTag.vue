<script setup>
defineProps({ type: { type: String, default: '' } })
</script>

<template><span class="tag" :class="type">{{ type }}</span></template>

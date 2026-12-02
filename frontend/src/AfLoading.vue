<script setup>
defineProps({ title: { type: String, required: true }, detail: { type: String, default: '' } })
</script>
<template>
  <div class="af-loading" role="status" aria-live="polite" aria-atomic="true"><span class="af-spinner" aria-hidden="true"></span><div><strong>{{ title }}</strong><p v-if="detail">{{ detail }}</p></div></div>
</template>

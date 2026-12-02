<script setup>
defineProps({ name: { type: String, required: true } })
const paths = {
  competencies: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12l2 2 5-5M8 18h8',
  documents: 'M14 2H5v20h14V7zM14 2v6h5M8 12h8M8 16h8',
  recommendations: 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  guidance: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2v-8.5A8.5 8.5 0 0 1 10.5 5H12M17 2v8M13 6h8M7 12h8M7 16h5',
  training: 'M4 19V9M10 19V5M16 19v-7M22 19H2M14 5l4-3 4 3',
  courses: 'M12 6C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2Zm0 0v15',
  user: 'M20 21v-2a7 7 0 0 0-14 0v2M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  menu: 'M4 6h16M4 12h16M4 18h16', close: 'm6 6 12 12M6 18 18 6',
  logout: 'M9 5H4v14h5M10 12h11m-4-4 4 4-4 4', chevron: 'm8 10 4 4 4-4'
}
</script>
<template>
  <svg class="af-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]" /></svg>
</template>

<template>
  <div class="participation-bar">
    <div v-for="(label, i) in labels" :key="label" class="bar-row">
      <span class="row-label">{{ label }}</span>
      <div class="bar-track">
        <div
          class="bar-fill"
          :style="{ width: Math.min(100, Math.max(0, values[i] || 0)) + '%', background: colorFor(values[i] || 0) }"
        />
        <span class="bar-value">{{ (values[i] || 0).toFixed(1) }}%</span>
      </div>
    </div>
  </div>
</template>
<script setup>
defineProps({
  labels: { type: Array, default: () => [] },
  values: { type: Array, default: () => [] }
})
function colorFor(v) {
  if (v >= 80) return '#52c41a'
  if (v >= 60) return '#faad14'
  return '#f5222d'
}
</script>
<style scoped>
.participation-bar {
  padding: 12px 4px;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  flex: 1;
  min-height: 180px;
  max-height: 420px;
  overflow-y: auto;
}
.bar-row { display: flex; align-items: center; gap: 8px; }
.row-label { width: 84px; font-size: 11.5px; color: #4e5969; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: none; }
.bar-track { flex: 1; height: 20px; background: #f3f4f6; border-radius: 10px; position: relative; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 10px; transition: width 0.3s; }
.bar-value { position: absolute; right: 8px; top: 0; line-height: 20px; font-size: 11px; color: #374151; font-weight: 500; }
</style>

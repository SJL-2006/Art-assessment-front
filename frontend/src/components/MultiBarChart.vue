<template>
  <div class="multi-bar-chart">
    <div class="chart-legend">
      <span v-for="s in series" :key="s.name" class="legend-item">
        <i :style="{ background: s.color }" />{{ s.name }}
      </span>
    </div>
    <div class="chart-body">
      <div v-for="(_, i) in labels" :key="i" class="bar-group">
        <div
          v-for="s in series"
          :key="s.name"
          class="bar"
          :style="{ height: Math.max(0, (s.values[i] || 0)) + '%', background: s.color }"
          :title="s.name + ': ' + (s.values[i] || 0) + '%'"
        />
      </div>
    </div>
    <div class="chart-labels">
      <span v-for="l in labels" :key="l">{{ l }}</span>
    </div>
  </div>
</template>
<script setup>
defineProps({
  labels: { type: Array, default: () => [] },
  series: { type: Array, default: () => [] },
  decimals: Boolean
})
</script>
<style scoped>
.multi-bar-chart { padding: 12px; }
.chart-legend { display: flex; gap: 12px; margin-bottom: 10px; }
.legend-item { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #6b7280; }
.legend-item i { width: 12px; height: 12px; border-radius: 2px; display: inline-block; }
.chart-body { display: flex; align-items: flex-end; gap: 4px; height: 140px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
.bar-group { display: flex; flex: 1; gap: 2px; height: 100%; align-items: flex-end; justify-content: center; }
.bar { width: 8px; min-height: 1px; border-radius: 2px 2px 0 0; transition: height 0.3s; }
.chart-labels { display: flex; gap: 4px; margin-top: 6px; }
.chart-labels span { flex: 1; text-align: center; font-size: 10px; color: #9ca3af; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>

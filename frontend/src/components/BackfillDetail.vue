<template>
  <BaseModal :open="modelValue" title="补录详情" @close="$emit('update:modelValue', false)">
    <div v-if="record" class="detail-content">
      <p><b>学生：</b>{{ record.studentName || '—' }}</p>
      <p><b>学科：</b>{{ record.subject || '—' }}</p>
      <p><b>成绩：</b>{{ record.score ?? '—' }}</p>
      <p><b>状态：</b>{{ record.status || '—' }}</p>
    </div>
  </BaseModal>
</template>
<script setup>
import BaseModal from './BaseModal.vue'
defineProps({ modelValue: Boolean, record: Object })
defineEmits(['update:modelValue'])
</script>
<style scoped>
.detail-content p { margin: 8px 0; font-size: 13px; color: #4e5969; }
</style>

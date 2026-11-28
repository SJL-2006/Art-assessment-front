<template>
  <article class="panel-card flow-card">
    <header class="panel-head">
      <div>
        <h3>补录流程</h3>
        <p>学生申请 → 教师核实 → 学校入账</p>
      </div>
      <div class="scope-tag" v-if="scopeLabel">{{ scopeLabel }}</div>
    </header>
    <div class="flow-steps">
      <div class="step"><span>1</span>学生申请/教师提交</div>
      <div class="step"><span>2</span>教师核实</div>
      <div class="step"><span>3</span>学校确认入账</div>
    </div>
    <div v-if="stats" class="stats-row">
      <div class="stat-item"><b>{{ stats.total ?? 0 }}</b><span>台账总数</span></div>
      <div class="stat-item amber"><b>{{ stats.pending ?? 0 }}</b><span>待核实</span></div>
      <div class="stat-item blue"><b>{{ stats.verified ?? 0 }}</b><span>待入账</span></div>
      <div class="stat-item green"><b>{{ stats.approved ?? 0 }}</b><span>已入账</span></div>
    </div>
  </article>
</template>
<script setup>
defineProps({ stats: Object, role: String, scopeLabel: String })
</script>
<style scoped>
.panel-card {
  padding: 16px 18px 18px;
  border: 1px solid #ece4d6;
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf8 0%, #fbf8f2 100%);
  box-shadow: 0 10px 26px rgba(82, 70, 55, 0.05);
}
.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.panel-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #3a4356;
}
.panel-head h3::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 7px;
  border-radius: 50%;
  background: #6f947e;
  box-shadow: 0 0 0 4px rgba(111, 148, 126, 0.14);
  vertical-align: 1px;
}
.panel-head p {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: #8b8578;
}
.flow-card { margin-bottom: 16px; }
.scope-tag {
  padding: 3px 10px;
  border-radius: 10px;
  font-size: 11px;
  color: #4f7560;
  background: #f2f7f3;
  border: 1px solid rgba(111, 148, 126, 0.4);
}
.flow-steps { display: flex; gap: 12px; padding: 12px 0; }
.step {
  flex: 1;
  text-align: center;
  padding: 10px;
  background: #f6f8fb;
  border-radius: 6px;
  font-size: 12px;
  color: #4e5969;
}
.step span {
  display: inline-block;
  width: 20px;
  height: 20px;
  line-height: 20px;
  border-radius: 50%;
  background: #5b6e9e;
  color: #fff;
  margin-right: 4px;
  font-size: 11px;
}
.stats-row {
  display: flex;
  gap: 14px;
  padding-top: 10px;
  border-top: 1px dashed #e6ded0;
  margin-top: 4px;
}
.stat-item {
  flex: 1;
  text-align: center;
  font-size: 11px;
  color: #8b8578;
}
.stat-item b {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: #3a4356;
  font-variant-numeric: tabular-nums;
  margin-bottom: 2px;
}
.stat-item.amber b { color: #d48806; }
.stat-item.blue b { color: #5b6e9e; }
.stat-item.green b { color: #4f7560; }
</style>

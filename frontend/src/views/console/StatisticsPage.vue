<template>
  <div class="c-page">
    <header class="c-page-head">
      <div>
        <h2>数据统计</h2>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <div class="actions">
        <button class="c-btn outline" @click="exportAll">
          <AppIcon name="download" :size="16" />导出数据
        </button>
      </div>
    </header>

    <div v-if="focusInfo" class="focus-banner">
      <span class="focus-icon"><AppIcon name="target" :size="17" /></span>
      <div class="focus-main">
        <b>正在查看：{{ focusInfo.name }}</b>
        <span>{{ focusInfo.scopeText }} · {{ focusInfo.grade }}{{ focusInfo.subject }}</span>
      </div>
      <button class="c-btn ghost sm" @click="clearFocus">清除定位</button>
    </div>

    <section class="c-card">
      <div class="filter-row">
        <RegionCascade
          v-if="role !== 'school'"
          :role="role"
          :districts-list="districtOptions"
          :schools-list="schoolsList"
          v-model:district-id="form.districtId"
          v-model:school-id="form.schoolId"
        />
        <select v-model="form.grade" class="c-select">
          <option value="">全部年级</option>
          <option v-for="g in gradeOptions" :key="g">{{ g }}</option>
        </select>
        <select v-model="form.subject" class="c-select">
          <option value="">全部学科</option>
          <option value="music">音乐</option>
          <option value="art">美术</option>
        </select>
        <div class="spacer" />
        <button class="c-btn ghost" @click="resetFilters">
          <AppIcon name="refresh" :size="15" />重置
        </button>
        <button class="c-btn primary" :disabled="loading" @click="applyFilters">
          <AppIcon name="search" :size="15" />{{ loading ? '查询中…' : '查询' }}
        </button>
      </div>
    </section>

    <p v-if="error" class="c-status error">统计数据加载失败：{{ error }}</p>

    <section class="c-kpi-grid">
      <article v-for="kpi in kpis" :key="kpi.label" class="c-kpi">
        <div>
          <p class="k-label">{{ kpi.label }}</p>
          <p class="k-value">{{ kpi.value }}<small>{{ kpi.unit }}</small></p>
          <p class="k-foot">{{ kpi.foot }}</p>
        </div>
        <span class="k-icon" :class="kpi.tone"><AppIcon :name="kpi.icon" :size="21" /></span>
      </article>
    </section>

    <section class="charts-row">
      <!-- 学校端：各年级得分率 + 音乐vs美术分拆 -->
      <template v-if="role === 'school'">
        <article class="c-card">
          <header class="c-card-head">
            <h3>各年级平均得分率</h3>
            <span class="hint">本校 · 当前周期</span>
          </header>
          <BarChart :labels="chartLabels" :values="chartValues" :colors="barColors" decimals />
        </article>
        <article class="c-card">
          <header class="c-card-head">
            <h3>音乐 vs 美术得分率</h3>
            <span class="hint">按年级分学科</span>
          </header>
          <MultiBarChart :labels="gradeLabels" :series="subjectSeries" decimals />
        </article>
      </template>

      <!-- 区县端：各学校得分率 + 红黄绿参与率 -->
      <template v-else-if="role === 'district'">
        <article class="c-card">
          <header class="c-card-head">
            <h3>各学校平均得分率</h3>
            <span class="hint">柱状图 · 越高越好</span>
          </header>
          <BarChart :labels="chartLabels" :values="chartValues" :colors="schoolBarColors" decimals />
        </article>
        <article class="c-card">
          <header class="c-card-head">
            <h3>薄弱学校标记</h3>
            <span class="hint">红=参与率<60% 黄=60-80% 绿=≥80%</span>
          </header>
          <ParticipationBar :labels="chartLabels" :values="participationValues" />
        </article>
      </template>

      <!-- 市州端：各区县得分率 + 各区县参与率 -->
      <template v-else>
        <article class="c-card">
          <header class="c-card-head">
            <h3>各区县平均得分率</h3>
            <span class="hint">宏观对比</span>
          </header>
          <BarChart :labels="chartLabels" :values="chartValues" :colors="barColors" decimals />
        </article>
        <article class="c-card">
          <header class="c-card-head">
            <h3>各区县参与率</h3>
            <span class="hint">覆盖广度</span>
          </header>
          <LineChart :labels="chartLabels" :series="participationSeries" suffix="%" />
        </article>
      </template>
    </section>

    <section class="c-card">
      <header class="c-card-head detail-head">
        <div>
          <h3>统计明细</h3>
          <p class="hint">
            {{ scopeHint }} · {{ applied.grade || '全部年级' }} · {{ applied.subject || '全部学科' }}
            <span v-if="loading" class="loading-chip">加载中…</span>
          </p>
        </div>
        <label class="c-search">
          <AppIcon name="search" :size="15" />
          <input v-model="detailKeyword" class="c-input" :placeholder="`搜索${dimensionLabel}名称`" />
        </label>
      </header>
      <div v-if="visibleGroups.length" class="c-table-wrap">
        <table class="c-table">
          <thead>
            <tr>
              <!-- 学校端：年级 + 音美分拆 -->
              <template v-if="role === 'school'">
                <th>年级</th>
                <th>测评人数</th>
                <th>参与率</th>
                <th>音乐得分率</th>
                <th>美术得分率</th>
                <th>及格率</th>
                <th>操作</th>
              </template>
              <!-- 区县端：学校 + 红黄绿标记 -->
              <template v-else-if="role === 'district'">
                <th>学校</th>
                <th>参与率</th>
                <th>状态</th>
                <th>平均得分率</th>
                <th>及格率</th>
                <th>操作</th>
              </template>
              <!-- 市州端：区县 + 覆盖情况 -->
              <template v-else>
                <th>区县</th>
                <th>覆盖学校</th>
                <th>参与率</th>
                <th>平均得分率</th>
                <th>及格率</th>
                <th>操作</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in visibleGroups" :key="g.key">
              <!-- 学校端行 -->
              <template v-if="role === 'school'">
                <td><div class="c-cell-name">{{ g.label }}</div></td>
                <td class="c-num">{{ fmt(g.agg.participants) }}</td>
                <td><span class="rate">{{ g.agg.participation.toFixed(1) }}%</span></td>
                <td class="c-num">{{ (g.agg.musicAvg || 0).toFixed(1) }}%</td>
                <td class="c-num">{{ (g.agg.artAvg || 0).toFixed(1) }}%</td>
                <td class="c-num">{{ g.agg.passRate.toFixed(1) }}%</td>
                <td><button class="c-link-btn" @click="exportRow(g)">导出</button></td>
              </template>
              <!-- 区县端行 -->
              <template v-else-if="role === 'district'">
                <td>
                  <div class="c-cell-name">{{ g.label }}</div>
                  <div class="c-cell-sub">{{ g.sub }}</div>
                </td>
                <td><span class="rate" :style="{ color: schoolBarColors[visibleGroups.indexOf(g)] }">{{ g.agg.participation.toFixed(1) }}%</span></td>
                <td><span class="status-pill" :class="statusTone(g.agg.participation)">{{ statusText(g.agg.participation) }}</span></td>
                <td class="c-num">{{ g.agg.avgScore.toFixed(1) }}%</td>
                <td class="c-num">{{ g.agg.passRate.toFixed(1) }}%</td>
                <td><button class="c-link-btn" @click="exportRow(g)">导出</button></td>
              </template>
              <!-- 市州端行 -->
              <template v-else>
                <td>
                  <div class="c-cell-name">{{ g.label }}</div>
                  <div class="c-cell-sub">{{ g.sub }}</div>
                </td>
                <td class="c-num">{{ fmt(g.agg.schoolCount || 0) }} <span class="c-muted">所</span></td>
                <td><span class="rate">{{ g.agg.participation.toFixed(1) }}%</span></td>
                <td class="c-num">{{ g.agg.avgScore.toFixed(1) }}%</td>
                <td class="c-num">{{ g.agg.passRate.toFixed(1) }}%</td>
                <td><button class="c-link-btn" @click="exportRow(g)">导出</button></td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="c-empty">
        <AppIcon name="chart" :size="38" />
        {{ groups.length ? '没有匹配的统计明细' : '当前筛选条件下暂无统计数据' }}
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import BarChart from '../../components/BarChart.vue'
import LineChart from '../../components/LineChart.vue'
import MultiBarChart from '../../components/MultiBarChart.vue'
import ParticipationBar from '../../components/ParticipationBar.vue'
import RegionCascade from '../../components/RegionCascade.vue'
import { api } from '@/api'
import { normalizeRegions, filterByLevel } from '@/utils/regionUtils'
import { toast } from '../../data/toast'
import { db, grades as fallbackGrades, downloadCsv } from '../../data/consoleData'

const props = defineProps({ role: { type: String, default: 'school' } })
const role = computed(() => props.role)

const subtitle = computed(
  () =>
    ({
      school: '按年级查看本校艺术测评成绩、参与率与及格率，支持一键导出',
      district: '按学校、年级查看区县测评数据，支持导出统计报表',
      city: '按区县、学校、年级多维度查看全市艺术测评数据，支持分级导出'
    })[props.role]
)

const form = reactive({ districtId: '', schoolId: '', grade: '', subject: '' })
const applied = reactive({ districtId: '', schoolId: '', grade: '', subject: '' })
const focusInfo = ref(null)

const loading = ref(false)
const error = ref('')
const me = ref(null)
const raw = ref({ summary: {}, by_subject: [], by_grade: [], by_school: [], by_region: [] })
const regionsList = ref([])
const schoolsList = ref([])

const num = v => Number(v ?? 0) || 0
const pk = v => (v && typeof v === 'object' ? v.id : v)
const idOf = v => { const n = Number(pk(v)); return Number.isFinite(n) && n > 0 ? n : null }
const subjectLabel = code => ({ music: '音乐', art: '美术' }[code] || code)

// 当前账号自带的 scope（区县端必须自动按 region 过滤，否则后端返回全市数据）
const mySchoolId = computed(() => idOf(me.value?.school))
const myRegionId = computed(() => idOf(me.value?.region))

const districtOptions = computed(() =>
  filterByLevel(regionsList.value, 'district')
)
// 后端年级字典，失败时降级 consoleData 硬编码
const grades = ref([...fallbackGrades])
onMounted(async () => {
  try {
    const res = await api.exam.grades()
    if (Array.isArray(res) && res.length) grades.value = res
  } catch { /* 兜底 */ }
})

const gradeOptions = computed(() => {
  const set = new Set(grades.value)
  ;(raw.value.by_grade || []).forEach(g => g.label && set.add(g.label))
  return [...set]
})

const summary = computed(() => raw.value.summary || {})
const total = computed(() => {
  const participants = num(summary.value.participant_count)
  const participation = num(summary.value.participation_rate)
  const hasData = participants > 0 && participation > 0
  return {
    participants,
    eligible: num(summary.value.student_total),
    participation,
    avgScore: hasData ? num(summary.value.average_score_rate) : 0,
    passRate: hasData ? num(summary.value.pass_rate) : 0
  }
})

// 按学科拆分（学校端用）
const bySubject = computed(() => {
  const list = raw.value.by_subject || []
  const m = list.find(x => String(x.key) === 'music') || list.find(x => x.label?.includes('音乐')) || null
  const a = list.find(x => String(x.key) === 'art') || list.find(x => x.label?.includes('美术')) || null
  // 全校没参与 → 学科得分率也强制为 0
  const active = total.value.participants > 0 && total.value.participation > 0
  return {
    music: active ? num(m?.average_score_rate) : 0,
    art: active ? num(a?.average_score_rate) : 0
  }
})

// 薄弱学校数（区县端用：参与率<60%）
const weakSchoolCount = computed(() => {
  const list = raw.value.by_school || []
  return list.filter(s => num(s.participation_rate) < 60).length
})

// 均衡度（市州端用：区县间得分率标准差）
const cityStdDev = computed(() => {
  const list = (raw.value.by_region || []).map(r => num(r.average_score_rate)).filter(v => v > 0)
  if (list.length < 2) return 0
  const mean = list.reduce((a, b) => a + b, 0) / list.length
  const variance = list.reduce((s, v) => s + (v - mean) ** 2, 0) / list.length
  return Math.sqrt(variance)
})

const kpis = computed(() => {
  if (props.role === 'school') {
    return [
      { label: '测评人数', value: fmt(total.value.participants), unit: '人', icon: 'users', tone: 'blue', foot: `应测 ${fmt(total.value.eligible)} 人` },
      { label: '音乐得分率', value: bySubject.value.music.toFixed(1), unit: '%', icon: 'trend', tone: 'purple', foot: '本周期音乐测评' },
      { label: '美术得分率', value: bySubject.value.art.toFixed(1), unit: '%', icon: 'award', tone: 'amber', foot: '本周期美术测评' },
      { label: '及格率', value: total.value.passRate.toFixed(1), unit: '%', icon: 'target', tone: 'green', foot: '≥60% 为及格' }
    ]
  }
  if (props.role === 'district') {
    return [
      { label: '覆盖学校', value: fmt((raw.value.by_school || []).length), unit: '所', icon: 'school', tone: 'blue', foot: '本区县已参与' },
      { label: '整体参与率', value: total.value.participation.toFixed(1), unit: '%', icon: 'target', tone: 'green', foot: '实测 / 应测' },
      { label: '薄弱学校', value: weakSchoolCount.value, unit: '所', icon: 'warning', tone: 'red', foot: '参与率 < 60%' },
      { label: '区县平均得分率', value: total.value.avgScore.toFixed(1), unit: '%', icon: 'award', tone: 'purple', foot: '音乐 + 美术' }
    ]
  }
  // city
  return [
    { label: '覆盖区县', value: fmt((raw.value.by_region || []).length), unit: '个', icon: 'map', tone: 'blue', foot: '全市已参与' },
    { label: '覆盖学校', value: fmt((raw.value.by_school || []).length), unit: '所', icon: 'school', tone: 'indigo', foot: '累计参与' },
    { label: '全市平均得分率', value: total.value.avgScore.toFixed(1), unit: '%', icon: 'award', tone: 'purple', foot: '音乐 + 美术' },
    { label: '区县均衡度', value: cityStdDev.value.toFixed(1), unit: '分', icon: 'trend', tone: 'amber', foot: '区县间得分率标准差（越小越均衡）' }
  ]
})

const dimension = computed(() => {
  if (props.role === 'school') return 'grade'
  if (props.role === 'district') return applied.schoolId ? 'grade' : 'school'
  if (applied.schoolId) return 'grade'
  if (applied.districtId) return 'school'
  return 'district'
})

const dimensionLabel = computed(() =>
  dimension.value === 'grade' ? '年级' : dimension.value === 'school' ? '学校' : '区县'
)

const groupSource = computed(() => {
  if (dimension.value === 'grade') return raw.value.by_grade || []
  if (dimension.value === 'school') return raw.value.by_school || []
  return raw.value.by_region || []
})

function groupSub(g) {
  if (dimension.value === 'grade') return applied.subject ? subjectLabel(applied.subject) : '音乐 + 美术'
  if (dimension.value === 'school') {
    const s = schoolsList.value.find(x => String(x.id) === String(g.key))
    return s?.region_name || '学校'
  }
  return '区县汇总'
}

const groups = computed(() =>
  groupSource.value
    .map(g => {
      // 按学科拆分得分率（学校端年级用）
      let musicAvg = 0, artAvg = 0
      if (dimension.value === 'grade') {
        const byG = raw.value.by_grade_by_subject || []
        const m = byG.find(x => x.label === g.label && String(x.subject) === 'music')
        const a = byG.find(x => x.label === g.label && String(x.subject) === 'art')
        musicAvg = num(m?.average_score_rate)
        artAvg = num(a?.average_score_rate)
        if (musicAvg === 0) musicAvg = bySubject.value.music
        if (artAvg === 0) artAvg = bySubject.value.art
      }
      // 市州端：区县下属学校数
      let schoolCount = 0
      if (dimension.value === 'district') {
        const sid = g.key ?? g.label
        schoolCount = (raw.value.by_school || []).filter(s => String(s.region_id ?? s.regionId ?? '') === String(sid) || String(s.region_name ?? '') === String(g.label)).length
      }
      // 参与率为 0 → 得分率/及格率也强制为 0（后端可能口径不一致：
      // 比如 average_score_rate 只从参与学校算、participation_rate 用应测算）
      const participants = num(g.participant_count)
      const participation = num(g.participation_rate)
      const hasData = participants > 0 && participation > 0
      return {
        key: g.key ?? g.label,
        label: g.label,
        sub: groupSub(g),
        agg: {
          participants,
          eligible: null,
          participation,
          avgScore: hasData ? num(g.average_score_rate) : 0,
          passRate: hasData ? num(g.pass_rate) : 0,
          musicAvg: hasData ? musicAvg : 0,
          artAvg: hasData ? artAvg : 0,
          schoolCount
        }
      }
    })
    .filter(g => g.label)
)

// 区县端学校状态标记
function statusTone(pr) { if (pr >= 80) return 'good'; if (pr >= 60) return 'warn'; return 'bad' }
function statusText(pr) { if (pr >= 80) return '达标'; if (pr >= 60) return '待加强'; return '薄弱' }

const detailKeyword = ref('')
const visibleGroups = computed(() => {
  const kw = detailKeyword.value.trim().toLowerCase()
  if (!kw) return groups.value
  return groups.value.filter(g => `${g.label} ${g.sub}`.toLowerCase().includes(kw))
})

const chartTitle = computed(() =>
  dimensionLabel.value === '区县' ? '各区县平均得分率' : dimensionLabel.value === '学校' ? '各学校平均得分率' : '各年级平均得分率'
)
const chartLabels = computed(() => groups.value.map(g => g.label))
const chartValues = computed(() => groups.value.map(g => Number(g.agg.avgScore.toFixed(1))))
const barColors = computed(() => chartValues.value.map(() => '#5b6e9e'))

// ===== 学校端：音乐 vs 美术按年级 =====
const gradeLabels = computed(() => (raw.value.by_grade || []).map(g => g.label).filter(Boolean))
const subjectSeries = computed(() => {
  const bySubjectGrade = raw.value.by_grade_by_subject || []
  // 按年级分组，音乐/美术各取一个值
  const musicVals = gradeLabels.value.map(lbl => {
    const row = bySubjectGrade.find(x => x.label === lbl && String(x.subject) === 'music')
    return row ? Number((row.average_score_rate || 0).toFixed(1)) : 0
  })
  const artVals = gradeLabels.value.map(lbl => {
    const row = bySubjectGrade.find(x => x.label === lbl && String(x.subject) === 'art')
    return row ? Number((row.average_score_rate || 0).toFixed(1)) : 0
  })
  // 若后端没给 by_grade_by_subject，退化：用 by_subject 全局均分
  const globalMusic = bySubject.value.music || 0
  const globalArt = bySubject.value.art || 0
  const allZeroM = musicVals.every(v => v === 0)
  const allZeroA = artVals.every(v => v === 0)
  return [
    { name: '音乐', color: '#5b6e9e', values: allZeroM ? gradeLabels.value.map(() => globalMusic) : musicVals },
    { name: '美术', color: '#d98960', values: allZeroA ? gradeLabels.value.map(() => globalArt) : artVals }
  ]
})

// ===== 区县端：按参与率红黄绿着色 + 参与率值 =====
const schoolBarColors = computed(() =>
  groups.value.map(g => {
    const pr = g.agg.participation
    if (pr >= 80) return '#52c41a'
    if (pr >= 60) return '#faad14'
    return '#f5222d'
  })
)
const participationValues = computed(() => groups.value.map(g => g.agg.participation))

// ===== 市州端：各区县参与率折线 =====
const participationSeries = computed(() => [
  {
    name: '参与率',
    color: '#5b6e9e',
    data: groups.value.map(g => Number(g.agg.participation.toFixed(1)))
  }
])

const trendLabels = (() => {
  const out = []
  const d = new Date()
  for (let i = 5; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1)
    out.push(`${m.getMonth() + 1}月`)
  }
  return out
})()
const trendSeries = computed(() => [
  { name: '参与率', color: '#5b6e9e', data: trendLabels.map(() => Number(total.value.participation.toFixed(1))) }
])

const schoolName = computed(() =>
  schoolsList.value.find(s => String(s.id) === String(applied.schoolId))?.name || ''
)
const regionName = computed(() =>
  regionsList.value.find(r => String(r.id) === String(applied.districtId))?.name || ''
)
const scopeHint = computed(() => {
  if (props.role === 'school') return '本校'
  if (props.role === 'district') return applied.schoolId ? schoolName.value : '本区县 · 全部学校'
  if (applied.schoolId) return schoolName.value
  if (applied.districtId) return `${regionName.value} · 全部学校`
  return '本市 · 全部区县'
})

function buildParams() {
  const params = {}
  if (props.role === 'school') {
    if (mySchoolId.value) params.school_id = mySchoolId.value
  } else if (applied.schoolId) {
    params.school_id = Number(applied.schoolId)
  } else if (applied.districtId) {
    params.region_id = Number(applied.districtId)
  } else if ((props.role === 'district' || props.role === 'city') && myRegionId.value) {
    // 区县/市州角色默认按自身 region 过滤（关键！不传会返回全市数据）
    params.region_id = myRegionId.value
  }
  if (applied.grade) params.grade = applied.grade
  if (applied.subject) params.subject = applied.subject
  return params
}

async function load() {
  loading.value = true
  error.value = ''
  const params = buildParams()
  console.warn('[StatisticsPage] role=', props.role, 'buildParams=', params, 'me.region=', me.value?.region, 'me.school=', me.value?.school)
  try {
    const res = await api.exam.statsAssessment(params)
    console.warn('[StatisticsPage] stats 原始响应:', JSON.stringify(res, null, 2).slice(0, 2000))
    raw.value = res || {}
  } catch (e) {
    error.value = e?.message || '请求失败'
    raw.value = { summary: {}, by_subject: [], by_grade: [], by_school: [], by_region: [] }
  } finally {
    loading.value = false
  }
}

async function loadLookups() {
  try { me.value = await api.profile.me() } catch { me.value = null }
  if (props.role === 'school') return
  try {
    const [regions, schools] = await Promise.all([
      api.org.regions({ page_size: 100 }),
      api.org.schools({ page_size: 100 })
    ])
    regionsList.value = normalizeRegions(regions?.list || [])
    schoolsList.value = schools?.list || []
  } catch {
    regionsList.value = []
    schoolsList.value = []
  }
}

watch(
  () => props.role,
  async () => {
    resetFilters()
    focusInfo.value = null
    await loadLookups()
    await load()
  }
)

onMounted(async () => {
  await loadLookups()
  if (db.focusPublish) {
    focusInfo.value = db.focusPublish
    form.grade = db.focusPublish.grade || ''
    form.subject = db.focusPublish.subjectCode || db.focusPublish.subject || ''
    Object.assign(applied, form)
    db.focusPublish = null
  }
  await load()
})

function applyFilters() {
  Object.assign(applied, form)
  load()
}

function resetFilters() {
  Object.assign(form, { districtId: '', schoolId: '', grade: '', subject: '' })
  Object.assign(applied, form)
  detailKeyword.value = ''
}

function clearFocus() {
  focusInfo.value = null
  form.grade = ''
  form.subject = ''
  Object.assign(applied, form)
  load()
}

function fmt(n) {
  return Number(n).toLocaleString('zh-CN')
}

function exportRow(group) {
  const { headers, row } = buildExportRow(group)
  downloadCsv(`艺术测评统计-${group.label}.csv`, headers, [row])
  toast(`「${group.label}」统计数据已导出`)
}

function buildExportRow(group) {
  if (props.role === 'school') {
    return {
      headers: ['年级', '测评人数', '参与率', '音乐得分率', '美术得分率', '整体及格率'],
      row: [
        group.label,
        group.agg.participants,
        group.agg.participation.toFixed(1) + '%',
        (group.agg.musicAvg || 0).toFixed(1) + '%',
        (group.agg.artAvg || 0).toFixed(1) + '%',
        group.agg.passRate.toFixed(1) + '%'
      ]
    }
  }
  if (props.role === 'district') {
    return {
      headers: ['学校', '参与率', '平均得分率', '及格率', '状态'],
      row: [
        group.label + (group.sub ? '（' + group.sub + '）' : ''),
        group.agg.participation.toFixed(1) + '%',
        group.agg.avgScore.toFixed(1) + '%',
        group.agg.passRate.toFixed(1) + '%',
        statusText(group.agg.participation)
      ]
    }
  }
  // city
  return {
    headers: ['区县', '覆盖学校(所)', '参与率', '平均得分率', '及格率'],
    row: [
      group.label + (group.sub ? '（' + group.sub + '）' : ''),
      group.agg.schoolCount || 0,
      group.agg.participation.toFixed(1) + '%',
      group.agg.avgScore.toFixed(1) + '%',
      group.agg.passRate.toFixed(1) + '%'
    ]
  }
}

function exportAll() {
  if (!visibleGroups.value.length) return toast('当前没有可导出的数据', 'error')
  const first = buildExportRow(visibleGroups.value[0])
  const rows = visibleGroups.value.map(g => buildExportRow(g).row)
  downloadCsv(
    `艺术测评统计-${scopeHint.value}-${dimensionLabel.value}.csv`,
    first.headers,
    rows
  )
  toast(`已导出 ${rows.length} 条统计数据`)
}
</script>

<style scoped>
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.filter-row .spacer {
  flex: 1;
}
.filter-row .c-select {
  width: auto;
  min-width: 118px;
}
.focus-banner {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px 16px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  background: #f5f0e6;
}
.focus-icon {
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eef1f7;
  color: #5b6e9e;
}
.focus-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.focus-main b {
  font-size: 12.5px;
  color: #1f2329;
}
.focus-main span {
  font-size: 11.5px;
  color: #6b7280;
}
.charts-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 14px;
  align-items: stretch;
}
.charts-row > .c-card {
  display: flex;
  flex-direction: column;
}
.rate {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
  color: #5b6e9e;
}
/* 区县端学校状态标记 */
.status-pill {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 11.5px;
  font-weight: 500;
}
.status-pill.good { background: #f6ffed; color: #389e0d; border: 1px solid #b7eb8f; }
.status-pill.warn { background: #fffbe6; color: #d48806; border: 1px solid #ffe58f; }
.status-pill.bad { background: #fff1f0; color: #cf1322; border: 1px solid #ffa39e; }
.detail-head {
  align-items: flex-start;
}
.detail-head .hint {
  margin: 4px 0 0;
}
.detail-head .c-search {
  width: 220px;
}
.loading-chip {
  margin-left: 6px;
  color: #5b6e9e;
  font-size: 11.5px;
}
@media (max-width: 1100px) {
  .charts-row {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 760px) {
  .detail-head {
    flex-direction: column;
  }
  .detail-head .c-search {
    width: 100%;
  }
}
</style>

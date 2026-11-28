<template>
  <div class="c-page">
    <header class="c-page-head">
      <div>
        <h2>测评发布</h2>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <div class="actions">
        <button class="c-btn outline" @click="emit('navigate', 'papers')">
          <AppIcon name="plus" :size="16" />新建试卷
        </button>
      </div>
    </header>

    <section class="c-kpi-grid">
      <article v-for="card in summary" :key="card.label" class="c-kpi">
        <div>
          <p class="k-label">{{ card.label }}</p>
          <p class="k-value">{{ card.value }}<small>{{ card.unit }}</small></p>
          <p class="k-foot">{{ card.foot }}</p>
        </div>
        <span class="k-icon" :class="card.tone"><AppIcon :name="card.icon" :size="21" /></span>
      </article>
    </section>

    <section class="publish-layout">
      <article class="c-card">
        <header class="c-card-head">
          <h3>发布新测评</h3>
          <span class="hint">{{ roleMeta[role].name }} · {{ roleMeta[role].scope }}</span>
        </header>
        <div class="c-form-grid">
          <div class="c-field full">
            <label>测评试卷<span class="req">*</span></label>
            <select v-model="form.paperId" class="c-select">
              <option value="">请选择要发布的试卷</option>
              <option v-for="p in rolePapers" :key="p.id" :value="p.id">
                {{ p.name }}（{{ p.subject }} · {{ p.grade || '未填年级' }}）
              </option>
            </select>
          </div>
          <div class="c-field">
            <label>测评学科</label>
            <input class="c-input" :value="selectedPaper?.subject || '—'" disabled />
          </div>
          <div class="c-field">
            <label>测评年级</label>
            <select v-model="form.grade" class="c-select">
              <option value="">全部年级</option>
              <option v-for="g in gradeOptions" :key="g">{{ g }}</option>
            </select>
          </div>

          <div class="c-field full">
            <label>发布范围</label>
            <div v-if="role === 'school'" class="fixed-scope">
              <AppIcon name="school" :size="16" />
              {{ schoolName }} · {{ form.grade || '全部年级' }}
            </div>
            <RegionCascade
              v-else
              :role="role"
              :districts-list="districtOptions"
              :schools-list="schools"
              v-model:district-id="form.districtId"
              v-model:school-id="form.schoolId"
            />
            <span class="tip">
              {{ role === 'city' ? '不选择区县/学校时，将按全市范围发布' : role === 'district' ? '不选择学校时，将向全区县学校发布' : '测评将发布给本校指定年级的全部学生' }}
            </span>
          </div>

          <div class="c-field">
            <label>开始时间<span class="req">*</span></label>
            <input v-model="form.start" type="datetime-local" class="c-input" />
          </div>
          <div class="c-field">
            <label>截止时间<span class="req">*</span></label>
            <input v-model="form.end" type="datetime-local" class="c-input" />
          </div>
          <div class="c-field">
            <label>预计覆盖</label>
            <div class="target-preview"><b>{{ targetCount ?? '—' }}</b> 人</div>
          </div>
        </div>
        <div class="publish-actions">
          <button class="c-btn ghost" @click="resetForm">重置</button>
          <button class="c-btn primary" :disabled="!selectedPaper || submitting" @click="publish">
            <AppIcon name="send" :size="16" />{{ submitting ? '发布中…' : '立即发布' }}
          </button>
        </div>
      </article>

      <article class="c-card preview">
        <header class="c-card-head">
          <h3>发布预览</h3>
          <span class="hint">发布前确认</span>
        </header>
        <template v-if="selectedPaper">
          <div class="preview-paper">
            <span class="preview-icon" :class="selectedPaper.subject === '音乐' ? 'blue' : 'pink'">
              <AppIcon :name="selectedPaper.subject === '音乐' ? 'music' : 'palette'" :size="22" />
            </span>
            <div>
              <p class="preview-name">{{ selectedPaper.name }}</p>
              <div class="preview-tags">
                <span class="c-tag blue">{{ selectedPaper.subject }}</span>
                <span class="c-tag purple">{{ selectedPaper.grade || '未填年级' }}</span>
                <span class="c-tag amber">{{ selectedPaper.ptypeLabel }}</span>
              </div>
            </div>
          </div>
          <ul class="preview-info">
            <li><span>试卷类型</span><b>{{ selectedPaper.ptypeLabel }}</b></li>
            <li><span>题量 / 总分</span><b>{{ selectedPaper.questionCount }} 题 / {{ selectedPaper.totalScore }} 分</b></li>
            <li><span>发布范围</span><b>{{ scopeText }}</b></li>
            <li><span>测评时间</span><b>{{ displayTime(form.start) }} 至 {{ displayTime(form.end) }}</b></li>
            <li><span>测评时长</span><b>{{ selectedPaper.duration ? selectedPaper.duration + ' 分钟' : '—' }}</b></li>
            <li><span>预计覆盖</span><b>{{ targetCount ?? '—' }} 名学生</b></li>
          </ul>
        </template>
        <div v-else class="preview-empty">
          <AppIcon name="paper" :size="34" />
          选择一份试卷后查看发布预览
        </div>
        <div class="preview-tips">
          <p><AppIcon name="check-circle" :size="14" />发布后，学生可在规定时间内进入测评作答</p>
          <p><AppIcon name="check-circle" :size="14" />截止时间到达后系统自动收卷并生成统计</p>
          <p><AppIcon name="check-circle" :size="14" />未结束的测评可在下方列表中随时撤回</p>
        </div>
      </article>
    </section>

    <section class="c-card">
      <header class="c-card-head">
        <h3>已发布测评</h3>
        <div class="c-segmented">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            class="item"
            :class="{ active: statusFilter === tab.key }"
            @click="statusFilter = tab.key"
          >{{ tab.name }} {{ tab.count }}</button>
        </div>
      </header>

      <p v-if="loading" class="c-status">发布记录加载中…</p>
      <p v-else-if="error" class="c-status error">发布记录加载失败：{{ error }}</p>

      <div v-if="visibleRecords.length" class="c-table-wrap">
        <table class="c-table">
          <thead>
            <tr>
              <th>测评名称</th>
              <th>发布范围</th>
              <th>测评时间</th>
              <th>参与进度</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rec in visibleRecords" :key="rec.id">
              <td>
                <div class="c-cell-main">
                  <span class="record-icon" :class="rec.subject === '音乐' ? 'blue' : 'pink'">
                    <AppIcon :name="rec.subject === '音乐' ? 'music' : 'palette'" :size="16" />
                  </span>
                  <div>
                    <div class="c-cell-name">{{ rec.name }}</div>
                    <div class="c-cell-sub">{{ rec.grade }} · {{ rec.duration ? rec.duration + ' 分钟' : '不计时' }} · {{ rec.subject }}</div>
                  </div>
                </div>
              </td>
              <td class="scope-cell">{{ rec.scopeText }}</td>
              <td class="time-cell">
                <div>{{ displayTime(rec.start) }}</div>
                <div class="c-cell-sub">至 {{ displayTime(rec.end) }}</div>
              </td>
              <td>
                <div v-if="rec.target != null" class="progress-cell">
                  <div class="c-progress"><span :style="{ width: progressOf(rec) + '%' }" /></div>
                  <span class="c-num">{{ fmt(rec.submitted) }} / {{ fmt(rec.target) }}</span>
                </div>
                <span v-else class="c-muted">—</span>
              </td>
              <td>
                <span class="c-tag" :class="publishStatusMeta[publishStatus(rec)].tag">
                  <i class="c-dot" />{{ publishStatusMeta[publishStatus(rec)].label }}
                </span>
              </td>
              <td>
                <div class="c-row-actions">
                  <button class="c-link-btn" @click="viewStats(rec)">查看数据</button>
                  <button v-if="rec.status !== 'recalled'" class="c-link-btn danger" @click="askRevoke(rec)">撤回</button>
                  <span v-else class="c-muted">已撤回</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="!loading" class="c-empty">
        <AppIcon name="send" :size="38" />
        暂无{{ statusFilter === 'all' ? '' : statusTabs.find(t => t.key === statusFilter)?.name }}测评
      </div>
    </section>

    <BaseModal v-model="confirmOpen" title="撤回测评" width="440px">
      <p class="confirm-text">
        确定要撤回「{{ revokeTarget?.name }}」吗？撤回后学生将无法继续作答，已提交的数据会保留。
      </p>
      <template #footer>
        <button class="c-btn ghost" @click="confirmOpen = false">取消</button>
        <button class="c-btn danger" :disabled="revoking" @click="confirmRevoke">
          {{ revoking ? '撤回中…' : '确认撤回' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import BaseModal from '../../components/BaseModal.vue'
import RegionCascade from '../../components/RegionCascade.vue'
import { toast } from '../../data/toast'
import {
  db,
  grades as fallbackGrades,
  localInputValue,
  publishStatus as calcPublishStatus,
  publishStatusMeta,
  roleMeta
} from '../../data/consoleData'
import { api } from '@/api'
import { normalizeRegions, filterByLevel } from '@/utils/regionUtils'

const props = defineProps({ role: { type: String, default: 'school' } })
const emit = defineEmits(['navigate'])

const role = computed(() => props.role)
const subtitle = computed(
  () =>
    ({
      school: '将学校测评试卷发布到指定年级，实时查看参与进度与数据统计',
      district: '将区县测评试卷按学校、年级逐级下发，统一跟踪各校参与情况',
      city: '将市州统考试卷按区县、学校分级发布，掌握全市测评进度'
    })[props.role]
)

function pk(v) {
  return v && typeof v === 'object' ? v.id : v
}
function idOf(v) {
  const n = Number(pk(v))
  return Number.isFinite(n) && n > 0 ? n : null
}
function fmtTime(v) {
  return v ? String(v).slice(0, 16).replace('T', ' ') : '—'
}
function subjectName(code) {
  return ({ music: '音乐', art: '美术' }[code] || code || '—')
}

const me = ref(null)
const mySchool = ref(null)
const myRegion = ref(null)
const papers = ref([])
const publishes = ref([])
const regions = ref([])
const schools = ref([])
const loading = ref(false)
const error = ref('')
const submitting = ref(false)
const revoking = ref(false)
const targetCount = ref(null)

const mySchoolId = computed(() => idOf(me.value?.school) || mySchool.value?.id || null)
const myRegionId = computed(() => idOf(me.value?.region) || myRegion.value?.id || null)
const schoolName = computed(() => mySchool.value?.name || '本校')
const districtOptions = computed(() => regions.value.filterByLevel(allRegions.value, 'district'))
const schoolMap = computed(() => Object.fromEntries(schools.value.map(s => [String(s.id), s])))
const regionMap = computed(() => Object.fromEntries(regions.value.map(r => [String(r.id), r])))

const rolePapers = computed(() => papers.value.map(p => ({
  id: p.id,
  name: p.title,
  subject: subjectName(p.subject),
  subjectCode: p.subject,
  grade: p.grade || '',
  ptypeLabel: p.ptype === 'formal' ? '正式测评' : '练习',
  questionCount: p.question_count ?? 0,
  totalScore: p.total_score ?? 0,
  duration: Number(p.duration) || null
})))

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
  papers.value.forEach(p => p.grade && set.add(p.grade))
  return [...set]
})

const form = reactive({
  paperId: '',
  grade: '八年级',
  districtId: '',
  schoolId: '',
  start: localInputValue(0, 9),
  end: localInputValue(7, 18)
})

const selectedPaper = computed(() =>
  rolePapers.value.find(p => String(p.id) === String(form.paperId)) || null
)

watch(
  () => props.role,
  () => {
    resetForm()
    statusFilter.value = 'all'
    loadAll()
  }
)

watch(selectedPaper, paper => {
  if (paper) {
    if (paper.grade) form.grade = paper.grade
    refreshTarget()
  }
})

const scopeText = computed(() => {
  const gradeText = form.grade || '全部年级'
  if (props.role === 'school') return `${schoolName.value} · ${gradeText}`
  if (props.role === 'district') {
    const school = form.schoolId ? schoolMap.value[String(form.schoolId)]?.name : '全部学校'
    return `${myRegion.value?.name || '本区县'} · ${school || '全部学校'} · ${gradeText}`
  }
  const district = form.districtId
    ? regionMap.value[String(form.districtId)]?.name || '全部区县'
    : '全市'
  const school = form.schoolId ? schoolMap.value[String(form.schoolId)]?.name : ''
  return `${district}${school ? ' · ' + school : ''} · ${gradeText}`
})

async function refreshTarget() {
  if (!selectedPaper.value) {
    targetCount.value = null
    return
  }
  const params = {}
  if (props.role === 'school') {
    if (mySchoolId.value) params.school_id = mySchoolId.value
  } else if (form.schoolId) {
    params.school_id = Number(form.schoolId)
  } else if (form.districtId) {
    params.region_id = Number(form.districtId)
  } else if (props.role === 'district' && myRegionId.value) {
    params.region_id = myRegionId.value
  }
  if (form.grade) params.grade = form.grade
  if (selectedPaper.value.subjectCode) params.subject = selectedPaper.value.subjectCode
  try {
    const res = await api.exam.statsAssessment(params)
    targetCount.value = Number(res?.summary?.student_total ?? 0)
  } catch {
    targetCount.value = null
  }
}

watch([() => form.grade, () => form.districtId, () => form.schoolId], refreshTarget)

function displayTime(value) {
  return (value || '').replace('T', ' ')
}

const records = computed(() => {
  const paperMap = Object.fromEntries(papers.value.map(p => [String(p.id), p]))
  return publishes.value
    .map(p => {
      const paper = paperMap[String(pk(p.paper))]
      const hasProgress = p.participant_count != null || p.submission_count != null
      return {
        id: p.id,
        name: paper?.title || `试卷 #${pk(p.paper)}`,
        paper,
        subject: subjectName(paper?.subject),
        grade: p.grade || paper?.grade || '—',
        duration: Number(paper?.duration) || null,
        scopeText: scopeOf(p),
        start: fmtTime(p.start_at),
        end: fmtTime(p.end_at),
        startAt: p.start_at,
        target: hasProgress ? Number(p.participant_count ?? 0) : null,
        submitted: hasProgress ? Number(p.submission_count ?? 0) : 0,
        status: p.status,
        createdAt: fmtTime(p.created_at)
      }
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
})

function scopeOf(p) {
  const st = p.scope_type
  const school = schoolMap.value[String(pk(p.target_school))]?.name
  const region = regionMap.value[String(pk(p.target_region))]?.name
  if (st === 'school') return school || '本校'
  if (st === 'region') return region ? `${region} · 全部学校` : '全区县'
  if (st === 'class') return `${school || '指定学校'} · 班级#${pk(p.target_class) || '—'}`
  if (st === 'grade') return `${region || (props.role === 'city' ? '全市' : '全部范围')} · ${p.grade || '全部年级'}`
  return school || region || '—'
}

function publishStatus(rec) {
  if (rec.status === 'recalled') return 'done'
  if (!rec.startAt) return 'ongoing'
  return calcPublishStatus(rec)
}

const statusFilter = ref('all')
const statusTabs = computed(() => {
  const counts = { ongoing: 0, pending: 0, done: 0 }
  records.value.forEach(r => counts[publishStatus(r)]++)
  return [
    { key: 'all', name: '全部', count: records.value.length },
    { key: 'ongoing', name: '进行中', count: counts.ongoing },
    { key: 'pending', name: '待开始', count: counts.pending },
    { key: 'done', name: '已结束', count: counts.done }
  ]
})
const visibleRecords = computed(() =>
  statusFilter.value === 'all'
    ? records.value
    : records.value.filter(r => publishStatus(r) === statusFilter.value)
)

const summary = computed(() => {
  const counts = { ongoing: 0, pending: 0, done: 0 }
  records.value.forEach(r => counts[publishStatus(r)]++)
  return [
    { label: '进行中测评', value: counts.ongoing, icon: 'activity', tone: 'green', foot: '学生可正常作答', unit: '场' },
    { label: '待开始测评', value: counts.pending, icon: 'calendar', tone: 'blue', foot: '已排期待发布', unit: '场' },
    { label: '已结束测评', value: counts.done, icon: 'check-circle', tone: 'purple', foot: '含已撤回记录', unit: '场' },
    { label: '累计发布', value: fmt(records.value.length), icon: 'send', tone: 'amber', foot: '当前账号可见范围', unit: '场' }
  ]
})

function progressOf(rec) {
  if (!rec.target) return 0
  return Math.min(100, Math.round((rec.submitted / rec.target) * 100))
}
function fmt(n) {
  return Number(n || 0).toLocaleString('zh-CN')
}

function buildScope() {
  if (props.role === 'school') {
    if (!mySchoolId.value) return null
    return { scope_type: 'school', target_school: mySchoolId.value }
  }
  if (form.schoolId) {
    return { scope_type: 'school', target_school: Number(form.schoolId) }
  }
  if (props.role === 'district') {
    if (!myRegionId.value) return null
    return { scope_type: 'region', target_region: myRegionId.value }
  }
  if (form.districtId) {
    return { scope_type: 'region', target_region: Number(form.districtId) }
  }
  return { scope_type: 'grade' }
}

async function publish() {
  if (!selectedPaper.value) return toast('请先选择测评试卷', 'error')
  if (!form.start || !form.end) return toast('请设置测评开始与截止时间', 'error')
  if (new Date(form.end) <= new Date(form.start)) return toast('截止时间需晚于开始时间', 'error')

  const scope = buildScope()
  if (!scope) return toast('未获取到当前账号的学校/区县信息，无法发布', 'error')

  const body = {
    paper: Number(selectedPaper.value.id),
    ...scope,
    grade: form.grade || '',
    start_at: new Date(form.start).toISOString(),
    end_at: new Date(form.end).toISOString()
  }

  submitting.value = true
  try {
    await api.exam.publishCreate(body)
    toast('测评发布成功')
    form.paperId = ''
    await loadAll()
  } catch (e) {
    toast('发布失败：' + (e.message || '未知错误'), 'error')
  } finally {
    submitting.value = false
  }
}

function resetForm() {
  form.paperId = ''
  form.grade = '八年级'
  form.districtId = ''
  form.schoolId = ''
  form.start = localInputValue(0, 9)
  form.end = localInputValue(7, 18)
  targetCount.value = null
}

const confirmOpen = ref(false)
const revokeTarget = ref(null)

function askRevoke(rec) {
  revokeTarget.value = rec
  confirmOpen.value = true
}

async function confirmRevoke() {
  if (!revokeTarget.value) return
  revoking.value = true
  try {
    await api.exam.publishRecall(revokeTarget.value.id)
    confirmOpen.value = false
    toast('测评已撤回')
    await loadAll()
  } catch (e) {
    toast('撤回失败：' + (e.message || '未知错误'), 'error')
  } finally {
    revoking.value = false
  }
}

function viewStats(rec) {
  db.focusPublish = {
    id: rec.id,
    name: rec.name,
    subject: rec.subject,
    subjectCode: rec.paper?.subject,
    grade: rec.grade,
    scopeText: rec.scopeText
  }
  emit('navigate', 'statistics')
}

async function loadAll() {
  loading.value = true
  error.value = ''
  try {
    try { me.value = await api.profile.me() } catch { me.value = null }

    const [papersRes, pubsRes] = await Promise.all([
      api.exam.papers({ page_size: 100 }),
      api.exam.publishes({ page_size: 100 })
    ])
    papers.value = (papersRes?.list || []).sort((a, b) => (b.id || 0) - (a.id || 0))
    publishes.value = pubsRes?.list || []

    if (props.role === 'school') {
      const sid = idOf(me.value?.school)
      mySchool.value = sid ? await api.org.schoolDetail(sid).catch(() => null) : null
    } else {
      const [regionsRes, schoolsRes] = await Promise.all([
        api.org.regions({ page_size: 100 }),
        api.org.schools({ page_size: 100 })
      ])
      regions.value = normalizeRegions(regionsRes?.list || [])
      schools.value = schoolsRes?.list || []
      const rid = idOf(me.value?.region)
      myRegion.value = rid ? regions.value.find(r => r.id === rid) || null : null
    }
  } catch (e) {
    error.value = e.message || '请求失败'
    papers.value = []
    publishes.value = []
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await loadAll()
  if (db.focusPaperId) {
    const paper = rolePapers.value.find(p => String(p.id) === String(db.focusPaperId))
    if (paper) {
      form.paperId = paper.id
      if (paper.grade) form.grade = paper.grade
    }
    db.focusPaperId = null
  }
  if (db.focusPublish) db.focusPublish = null
})
</script>

<style scoped>
.publish-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 0.9fr);
  gap: 14px;
  align-items: start;
}
.publish-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #f0f3f9;
}
.fixed-scope {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 11px;
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  background: #f5f0e6;
  color: #4e5969;
  font-size: 13px;
}
.target-preview {
  display: flex;
  align-items: baseline;
  gap: 4px;
  height: 32px;
  padding: 0 11px;
  border-radius: 6px;
  background: #f5f0e6;
  color: #6b7280;
  font-size: 12px;
}
.target-preview b {
  font-size: 18px;
  color: #5b6e9e;
}
.preview {
  position: sticky;
  top: 78px;
}
.preview-paper {
  display: flex;
  gap: 12px;
  padding: 14px;
  border-radius: 8px;
  background: #f5f0e6;
}
.preview-icon {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.preview-icon.blue {
  background: #eaf2ff;
  color: #5b6e9e;
}
.preview-icon.pink {
  background: #fff0f6;
  color: #c41d7f;
}
.preview-name {
  margin: 0 0 7px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: #1f2329;
}
.preview-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}
.preview-info {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.preview-info li {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  font-size: 12px;
}
.preview-info span {
  flex: none;
  color: #86909c;
}
.preview-info b {
  text-align: right;
  font-weight: 500;
  color: #1f2329;
  line-height: 1.5;
}
.preview-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 44px 16px;
  color: #86909c;
  font-size: 12.5px;
  text-align: center;
}
.preview-empty svg {
  color: #c5cddb;
}
.preview-tips {
  margin-top: 16px;
  padding-top: 13px;
  border-top: 1px dashed #eef1f7;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.preview-tips p {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: #6b7280;
}
.preview-tips svg {
  flex: none;
  margin-top: 1px;
  color: #1a9c3f;
}
.record-icon {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.record-icon.blue {
  background: #eaf2ff;
  color: #5b6e9e;
}
.record-icon.pink {
  background: #fff0f6;
  color: #c41d7f;
}
.scope-cell {
  max-width: 230px;
  font-size: 12.5px;
  line-height: 1.5;
}
.time-cell {
  font-size: 12px;
  white-space: nowrap;
}
.progress-cell {
  min-width: 130px;
}
.progress-cell .c-progress {
  margin-bottom: 5px;
}
.progress-cell .c-num {
  font-size: 11.5px;
  color: #6b7280;
}
.confirm-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.75;
  color: #4e5969;
}
@media (max-width: 1100px) {
  .publish-layout {
    grid-template-columns: 1fr;
  }
  .preview {
    position: static;
  }
}
</style>

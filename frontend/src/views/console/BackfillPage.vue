<template>
  <div class="c-page">
    <header class="c-page-head">
      <div>
        <h2>测评补录</h2>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <div class="actions">
        <button class="c-btn outline" @click="exportRecords">
          <AppIcon name="download" :size="16" />导出补录台账
        </button>
      </div>
    </header>

    <BackfillFlow :stats="stats" :role="role" :scope-label="scopeLabel" />

    <section class="c-kpi-grid four">
      <article v-for="k in kpis" :key="k.label" class="c-kpi">
        <div>
          <p class="k-label">{{ k.label }}</p>
          <p class="k-value">{{ k.value }}<small>{{ k.unit }}</small></p>
          <p class="k-foot">{{ k.foot }}</p>
        </div>
        <span class="k-icon" :class="k.tone"><AppIcon :name="k.icon" :size="21" /></span>
      </article>
    </section>

    <section class="backfill-layout">
      <article class="panel-card form-card">
        <header class="panel-head">
          <div>
            <h3>{{ isSchool ? '直接补录' : '代为补录' }}</h3>
            <p>{{ isSchool ? '学校管理员录入后立即写入学生测评记录' : `${roleMeta[role].scopeType}管理员代为录入，立即生效` }}</p>
          </div>
          <span class="c-tag" :class="isSchool ? 'green' : 'blue'">{{ isSchool ? '本校' : roleMeta[role].scopeType + '范围' }}</span>
        </header>
        <div class="form-stack">
          <div class="c-field">
            <label>选择学生<span class="req">*</span></label>
            <select v-model="form.studentId" class="c-select">
              <option value="">请选择需要补录的学生</option>
              <option v-for="s in students" :key="s.id" :value="s.id">
                {{ s.name }} · {{ s.schoolName }}{{ s.studentNo !== '—' ? ' · ' + s.studentNo : '' }}
              </option>
            </select>
          </div>
          <div class="c-field">
            <label>测评学科</label>
            <div class="c-segmented">
              <button
                v-for="s in ['音乐', '美术']"
                :key="s"
                class="item"
                :class="{ active: form.subject === s }"
                @click="form.subject = s"
              >{{ s }}</button>
            </div>
          </div>
          <div class="c-field">
            <label>测评名称<span class="req">*</span></label>
            <input v-model="form.paperName" class="c-input" placeholder="如：2026 年秋季音乐测评" />
          </div>
          <div class="two-col">
            <div class="c-field">
              <label>补录成绩<span class="req">*</span></label>
              <input v-model.number="form.score" type="number" min="0" max="100" step="0.5" class="c-input" placeholder="0 - 100" />
            </div>
            <div class="c-field">
              <label>测评日期<span class="req">*</span></label>
              <input v-model="form.examDate" type="date" class="c-input" />
            </div>
          </div>
          <div class="c-field">
            <label>补录原因<span class="req">*</span></label>
            <select v-model="form.reason" class="c-select">
              <option v-for="r in reasons" :key="r">{{ r }}</option>
            </select>
          </div>
          <div class="c-field">
            <label>情况说明</label>
            <textarea v-model="form.detail" class="c-textarea" rows="3" placeholder="请简要说明补录依据，如考场记录、纸质答卷编号等" />
          </div>
          <button class="c-btn primary submit" :disabled="submitting" @click="submit">
            <AppIcon name="check" :size="16" />{{ submitting ? '提交中…' : '提交并写入成绩' }}
          </button>
          <p class="form-note">
            <AppIcon name="info" :size="14" />
            {{ isSchool
              ? '直接补录会立即写入成绩；教师端核实后的记录会进入「待入账」，由本页确认。'
              : '代为补录会立即写入成绩并纳入汇总；教师核实后的记录会进入「待入账」，由学校管理员确认。' }}
          </p>
        </div>
      </article>

      <article class="panel-card">
        <header class="panel-head record-head">
          <div>
            <h3>{{ isSchool ? '本校补录台账' : '辖区补录台账' }}</h3>
            <p>{{ isSchool ? '含教师核实待入账、学生申请与历史记录' : '学生申请 → 教师核实 → 学校入账 全流程跟踪（只读）' }}</p>
          </div>
          <label class="c-search">
            <AppIcon name="search" :size="15" />
            <input v-model="keyword" class="c-input" placeholder="搜索学生、学校或测评" />
          </label>
        </header>

        <div v-if="!isSchool && schoolStats.length" class="school-strip">
          <button class="school-chip" :class="{ active: schoolFilter === '' }" @click="schoolFilter = ''">
            <b>全部学校</b>
            <em>{{ records.length }} 条 · 待入账 {{ stats.verified }}</em>
          </button>
          <button
            v-for="s in schoolStats"
            :key="s.name"
            class="school-chip"
            :class="{ active: schoolFilter === s.name }"
            @click="schoolFilter = s.name"
          >
            <b>{{ s.name }}</b>
            <em>{{ s.total }} 条 · 待入账 {{ s.verified }}</em>
          </button>
        </div>

        <div class="c-tabs">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            class="c-tab"
            :class="{ active: statusFilter === tab.key }"
            @click="statusFilter = tab.key"
          >{{ tab.name }}<span class="count">{{ tab.count }}</span></button>
        </div>

        <div v-if="paged.length" class="c-table-wrap">
          <table class="c-table">
            <thead>
              <tr>
                <th>学生</th>
                <th v-if="!isSchool">学校</th>
                <th>来源</th>
                <th>学科 / 测评</th>
                <th>成绩</th>
                <th>提交时间</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="rec in paged" :key="rec.id" class="row-click" @click="openDetail(rec)">
                <td>
                  <div class="c-cell-name">{{ rec.studentName }}</div>
                  <div class="c-cell-sub">{{ rec.className || rec.studentNo }}</div>
                </td>
                <td v-if="!isSchool" class="school-cell">{{ rec.schoolName }}</td>
                <td>
                  <span class="source-tag" :class="rec.sourceRole">{{ sourceLabel(rec.sourceRole) }}</span>
                </td>
                <td>
                  <div>{{ rec.paperName }}</div>
                  <div class="c-cell-sub">{{ rec.subject }} · {{ rec.examDate }}</div>
                </td>
                <td>
                  <span v-if="rec.score != null" class="score">{{ rec.score.toFixed(1) }}</span>
                  <span v-else class="c-muted">待录入</span>
                </td>
                <td class="c-muted c-num time-cell">{{ rec.createdAt }}</td>
                <td>
                  <span class="c-tag" :class="statusMeta(rec.status).tone">
                    <i class="c-dot" />{{ statusMeta(rec.status).label }}
                  </span>
                </td>
                <td @click.stop>
                  <div class="c-row-actions">
                    <template v-if="isSchool && rec.status === 'verified'">
                      <button class="c-link-btn" @click="openApprove(rec)">确认入账</button>
                      <button class="c-link-btn danger" @click="openReject(rec)">驳回</button>
                    </template>
                    <button class="c-link-btn muted" @click="openDetail(rec)">查看</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="c-empty">
          <AppIcon name="edit" :size="38" />
          {{ records.length ? '该条件下暂无记录' : '暂无补录记录，学生端申请与教师核实结果会实时同步到这里' }}
        </div>

        <div v-if="recordsTotal > 0" class="c-pagination">
          <span class="total">第 {{ currentPage }} / {{ totalPages }} 页</span>
          <button class="c-page-btn" :disabled="currentPage === 1" @click="page = currentPage - 1">
            <AppIcon name="chevron-left" :size="14" />
          </button>
          <button
            v-for="n in pageNumbers"
            :key="n"
            class="c-page-btn"
            :class="{ active: n === currentPage }"
            @click="page = n"
          >{{ n }}</button>
          <button class="c-page-btn" :disabled="currentPage === totalPages" @click="page = currentPage + 1">
            <AppIcon name="chevron-right" :size="14" />
          </button>
        </div>
      </article>
    </section>

    <BaseModal v-model="approveOpen" title="确认入账" width="460px">
      <template v-if="approveTarget">
        <p class="confirm-text">
          确认将「{{ approveTarget.studentName }}」的「{{ approveTarget.paperName }}」成绩
          <b class="hl">{{ approveTarget.score?.toFixed(1) }} 分</b> 写入学生测评记录？
        </p>
        <ul class="confirm-list">
          <li><span>申请编号</span><b>{{ approveTarget.code }}</b></li>
          <li><span>来源</span><b>{{ approveTarget.sourceRole === 'student' ? '学生申请' : '教师核实' }}</b></li>
          <li><span>学科 / 日期</span><b>{{ approveTarget.subject }} · {{ approveTarget.examDate }}</b></li>
        </ul>
      </template>
      <template #footer>
        <button class="c-btn ghost" @click="approveOpen = false">取消</button>
        <button class="c-btn primary" :disabled="approving" @click="confirmApprove">
          {{ approving ? '入账中…' : '确认入账' }}
        </button>
      </template>
    </BaseModal>

    <BaseModal v-model="rejectOpen" title="驳回补录记录" width="440px">
      <p class="confirm-text">驳回后教师端与学生端都会看到驳回原因。</p>
      <div class="c-field" style="margin-top: 12px">
        <label>驳回原因<span class="req">*</span></label>
        <textarea v-model="rejectReason" class="c-textarea" rows="3" placeholder="如：该成绩已正常入账，无需补录" />
      </div>
      <template #footer>
        <button class="c-btn ghost" @click="rejectOpen = false">取消</button>
        <button class="c-btn danger" @click="confirmReject">确认驳回</button>
      </template>
    </BaseModal>

    <BackfillDetail v-model="detailOpen" :record="detailRecord" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import BaseModal from '../../components/BaseModal.vue'
import BackfillFlow from '../../components/BackfillFlow.vue'
import BackfillDetail from '../../components/BackfillDetail.vue'
import { toast } from '../../data/toast'
import { formatStudentNo } from '../../utils/idno'
import { dateStr, downloadCsv, roleMeta } from '../../data/consoleData'
import {
  statusMeta
} from '@/utils/backfillStore'
import { api } from '@/api'

const props = defineProps({ role: { type: String, default: 'school' } })
const role = computed(() => props.role)
const isSchool = computed(() => props.role === 'school')

const subtitle = computed(
  () =>
    ({
      school: '确认教师核实的补录成绩，或直接为本校学生补录测评成绩',
      district: '跟踪辖区内学生补录进度，统一纳入区县统计（只读）',
      city: '跟踪全市学生补录进度，统一纳入市州统计（只读）'
    })[props.role]
)

const reasons = ['缺考未参加', '设备故障未提交', '成绩录入异常', '跨校转学补测']

const me = ref(null)
const students = ref([])
const courses = ref([])
const schools = ref([])
const mySchool = ref(null)
const submitting = ref(false)

const form = reactive({
  studentId: '',
  subject: '音乐',
  paperName: '',
  score: null,
  examDate: dateStr(-1),
  reason: '缺考未参加',
  detail: ''
})

const records = ref([])
const recordsTotal = ref(0)
const loading = ref(false)
const keyword = ref('')
const statusFilter = ref('all')
const schoolFilter = ref('')
const page = ref(1)
const pageSize = ref(6)

function pkOf(v) {
  return v && typeof v === 'object' ? v.id : v
}
function idOf(v) {
  const n = Number(pkOf(v))
  return Number.isFinite(n) && n > 0 ? n : null
}

const mySchoolId = computed(() => idOf(me.value?.school) || mySchool.value?.id || null)
const myRegionId = computed(() => idOf(me.value?.region) || null)
const mySchoolName = computed(() => mySchool.value?.name || me.value?.school_name || '')

const scopeLabel = computed(() => {
  if (isSchool.value) return mySchoolName.value || roleMeta[props.role].scope
  return roleMeta[props.role].scope
})

const scope = computed(() => ({
  role: props.role,
  schoolId: mySchoolId.value,
  schoolName: mySchoolName.value
}))

const statsData = ref({ verified: 0, approved: 0, total: 0, pending: 0, rejected: 0 })
const stats = computed(() => statsData.value)

const kpis = computed(() => {
  const s = stats.value
  if (isSchool.value) {
    return [
      { label: '待入账', value: s.verified, unit: '条', foot: '教师已核实，等待确认', tone: 'amber', icon: 'clock' },
      { label: '已入账', value: s.approved, unit: '条', foot: '已写入学生测评记录', tone: 'green', icon: 'check-circle' },
      { label: '台账总数', value: s.total, unit: '条', foot: '含学生申请与直接补录', tone: 'blue', icon: 'list' },
      {
        label: '涉及学生',
        value: new Set(records.value.map(r => r.studentId)).size,
        unit: '人',
        foot: '按学生去重',
        tone: 'pink',
        icon: 'users'
      }
    ]
  }
  const schoolCount = new Set(records.value.map(r => r.schoolName).filter(n => n && n !== '—')).size
  return [
    { label: '台账总数', value: s.total, unit: '条', foot: roleMeta[props.role].scopeType + '补录累计', tone: 'blue', icon: 'list' },
    { label: '待入账', value: s.verified, unit: '条', foot: '教师已核实，待学校确认', tone: 'amber', icon: 'clock' },
    { label: '已入账', value: s.approved, unit: '条', foot: '已写入学生测评记录', tone: 'green', icon: 'check-circle' },
    { label: '覆盖学校', value: schoolCount, unit: '所', foot: '有补录记录的学校', tone: 'pink', icon: 'school' }
  ]
})

const sourceLabel = (r) =>
  ({ student: '学生申请', teacher: '教师核实', school: '学校补录', district: '区县补录', city: '市州补录' }[r] || '—')

const statusTabs = computed(() => {
  const base = isSchool.value
    ? [
        { key: 'all', name: '全部' },
        { key: 'verified', name: '待入账' },
        { key: 'pending', name: '待教师核实' },
        { key: 'approved', name: '已入账' },
        { key: 'rejected', name: '已驳回' }
      ]
    : [
        { key: 'all', name: '全部' },
        { key: 'pending', name: '待核实' },
        { key: 'verified', name: '待入账' },
        { key: 'approved', name: '已入账' },
        { key: 'rejected', name: '已驳回' }
      ]
  return base.map(t => ({
    ...t,
    count: t.key === 'all' ? records.value.length : records.value.filter(r => r.status === t.key).length
  }))
})

const schoolStats = computed(() => {
  const map = new Map()
  records.value.forEach(r => {
    const name = r.schoolName || '—'
    if (name === '—') return
    if (!map.has(name)) map.set(name, { name, total: 0, verified: 0 })
    const item = map.get(name)
    item.total += 1
    if (r.status === 'verified') item.verified += 1
  })
  return [...map.values()].sort((a, b) => b.total - a.total)
})

const totalPages = computed(() => Math.max(1, Math.ceil(recordsTotal.value / pageSize)))
const currentPage = computed(() => Math.min(page.value, totalPages.value))
const paged = computed(() => records.value)
const pageNumbers = computed(() => Array.from({ length: totalPages.value }, (_, i) => i + 1))

watch([keyword, statusFilter, schoolFilter], () => { page.value = 1; refresh() })

watch(
  () => props.role,
  () => {
    resetForm()
    keyword.value = ''
    statusFilter.value = 'all'
    schoolFilter.value = ''
    page.value = 1
    loadRefs()
  }
)

async function refresh() {
  loading.value = true
  try {
    const params = { page: Number(currentPage.value) || 1, page_size: Number(pageSize.value) || 6 }
    if (statusFilter.value !== 'all') params.status = statusFilter.value
    if (schoolFilter.value) params.school = schoolFilter.value
    const kw = keyword.value.trim()
    if (kw) params.search = kw
    // scope 过滤：学校端传 school_id，区县/市州端传 region_id
    if (isSchool.value && mySchoolId.value) params.school_id = mySchoolId.value
    if (!isSchool.value && myRegionId.value) params.region_id = myRegionId.value
    console.warn('[BackfillPage] refresh params:', params)
    const res = await api.exam.backfills(params)
    records.value = (res?.list || []).map(mapBackfill)
    recordsTotal.value = Number(res?.total) || 0
  } catch (e) {
    toast('加载补录记录失败：' + (e.message || '未知错误'), 'error')
    records.value = []
    recordsTotal.value = 0
  } finally {
    loading.value = false
  }
}

async function refreshStats() {
  try {
    const res = await api.exam.backfillStats()
    statsData.value = {
      verified: Number(res?.verified ?? 0),
      approved: Number(res?.approved ?? 0),
      total: Number(res?.total ?? 0),
      pending: Number(res?.pending ?? 0),
      rejected: Number(res?.rejected ?? 0)
    }
  } catch { /* stats 加载失败不阻塞 */ }
}

// 后端补录记录 → 前端展示结构
function mapBackfill(r) {
  const schoolRaw = r.school
  let schoolName = '—'
  if (schoolRaw && typeof schoolRaw === 'object') schoolName = schoolRaw.name || '—'
  else if (pkOf(schoolRaw)) schoolName = schoolMap.value[String(pkOf(schoolRaw))]?.name || `学校#${pkOf(schoolRaw)}`
  else if (mySchoolName.value) schoolName = mySchoolName.value
  const studentRaw = r.student
  return {
    id: r.id,
    code: r.code || `BF-${r.id}`,
    studentId: pkOf(studentRaw) || r.student_id,
    studentName: studentRaw?.real_name || studentRaw?.username || r.student_name || '—',
    studentNo: formatStudentNo(studentRaw?.student_no || r.student_no || ''),
    schoolId: pkOf(schoolRaw) || mySchoolId.value || '',
    schoolName,
    className: r.klass?.name || r.class_name || '',
    subject: r.subject === 'music' ? '音乐' : r.subject === 'art' ? '美术' : r.subject || '—',
    paperName: r.paper?.name || r.paper_name || r.exam_name || '—',
    score: r.score == null ? null : Number(r.score),
    examDate: r.exam_date || r.created_at?.slice(0, 10) || '',
    reason: r.reason || '—',
    detail: r.detail || '',
    sourceRole: r.source || r.created_by?.role || 'school',
    status: r.status || 'pending',
    createdAt: r.created_at?.replace('T', ' ').slice(0, 19) || ''
  }
}

function mapStudent(a) {
  const schoolRaw = a.school
  let schoolName = '—'
  if (schoolRaw && typeof schoolRaw === 'object') schoolName = schoolRaw.name || '—'
  else if (pkOf(schoolRaw)) schoolName = schoolMap.value[String(pkOf(schoolRaw))]?.name || `学校#${pkOf(schoolRaw)}`
  else if (mySchoolName.value) schoolName = mySchoolName.value
  return {
    id: a.id,
    name: a.real_name || a.username,
    studentNo: formatStudentNo(a.student_no),
    schoolId: pkOf(schoolRaw) || mySchoolId.value || '',
    schoolName
  }
}

const schoolMap = computed(() => Object.fromEntries(schools.value.map(s => [String(s.id), s])))

async function loadRefs() {
  try {
    me.value = await api.profile.me()
  } catch {
    me.value = null
  }

  try {
    if (isSchool.value) {
      const sid = idOf(me.value?.school)
      mySchool.value = sid ? await api.org.schoolDetail(sid).catch(() => null) : null
    } else {
      const res = await api.org.schools({ page_size: 100 })
      schools.value = res?.list || []
    }
  } catch {
    schools.value = []
  }

  try {
    const res = await api.accounts.list({ role: 'student', page_size: 200 })
    students.value = (res?.list || []).map(mapStudent)
  } catch {
    students.value = []
  }

  try {
    const res = await api.questionbank.courses()
    courses.value = res?.list || []
  } catch {
    courses.value = []
  }

  refresh()
  refreshStats()
}

function courseIdOf(subject) {
  const code = subject === '音乐' ? 'music' : 'art'
  return courses.value.find(c => c.name === subject)?.id || courses.value.find(c => c.code === code)?.id
}

function buildItem(data) {
  const comment = [
    `测评：${data.paperName}`,
    `日期：${data.examDate}`,
    `原因：${data.reason}`,
    data.code ? `补录编号：${data.code}` : '',
    data.detail ? `说明：${data.detail}` : ''
  ].filter(Boolean).join('；')
  const item = { score: Number(data.score), comment }
  const sid = Number(data.studentId)
  if (Number.isFinite(sid) && sid > 0) item.student_id = sid
  const courseId = courseIdOf(data.subject)
  if (courseId) item.course_id = courseId
  return item
}

function resetForm() {
  form.studentId = ''
  form.subject = '音乐'
  form.paperName = ''
  form.score = null
  form.examDate = dateStr(-1)
  form.reason = '缺考未参加'
  form.detail = ''
}

async function submit() {
  const student = students.value.find(s => String(s.id) === String(form.studentId))
  if (!student) return toast('请选择需要补录的学生', 'error')
  if (!form.paperName.trim()) return toast('请填写测评名称', 'error')
  if (form.score === null || form.score === '' || Number.isNaN(Number(form.score))) return toast('请填写补录成绩', 'error')
  const score = Number(form.score)
  if (score < 0 || score > 100) return toast('补录成绩需在 0 - 100 之间', 'error')
  if (!form.examDate) return toast('请选择测评日期', 'error')

  submitting.value = true
  try {
    await api.exam.backfillDirect({
      student_id: student.id,
      score,
      subject: form.subject === '音乐' ? 'music' : 'art',
      paper_name: form.paperName.trim(),
      exam_date: form.examDate,
      reason: form.reason,
      detail: form.detail.trim()
    })
    refresh()
    refreshStats()
    toast('补录成绩已写入学生测评记录', 'success')
    statusFilter.value = 'all'
    page.value = 1
    resetForm()
  } catch (e) {
    toast('补录失败：' + (e.message || '未知错误'), 'error')
  } finally {
    submitting.value = false
  }
}

/* ---------- 确认入账 ---------- */
const approveOpen = ref(false)
const approveTarget = ref(null)
const approving = ref(false)

function openApprove(rec) {
  if (rec.score == null) return toast('该记录尚未录入成绩，请先联系教师核实', 'error')
  approveTarget.value = rec
  approveOpen.value = true
}

async function confirmApprove() {
  const rec = approveTarget.value
  if (!rec) return

  approving.value = true
  try {
    await api.exam.backfillApprove(rec.id)
    refresh()
    refreshStats()
    approveOpen.value = false
    toast('成绩已入账并同步到学生端', 'success')
  } catch (e) {
    toast('入账失败：' + (e.message || '未知错误'), 'error')
  } finally {
    approving.value = false
  }
}

/* ---------- 驳回 ---------- */
const rejectOpen = ref(false)
const rejectTarget = ref(null)
const rejectReason = ref('')

function openReject(rec) {
  rejectTarget.value = rec
  rejectReason.value = ''
  rejectOpen.value = true
}

async function confirmReject() {
  if (!rejectReason.value.trim()) return toast('请填写驳回原因', 'error')
  try {
    await api.exam.backfillReject(rejectTarget.value.id, rejectReason.value.trim())
    refresh()
    refreshStats()
    rejectOpen.value = false
    toast('补录记录已驳回', 'info')
  } catch (e) {
    toast('驳回失败：' + (e.message || '未知错误'), 'error')
  }
}

/* ---------- 详情 / 导出 ---------- */
const detailOpen = ref(false)
const detailRecord = ref(null)
function openDetail(rec) {
  detailRecord.value = rec
  detailOpen.value = true
}

function exportRecords() {
  if (!records.value.length) return toast('当前没有可导出的补录记录', 'error')
  downloadCsv(
    '艺术测评补录台账.csv',
    ['申请编号', '学生', '学籍号', '学校', '班级', '学科', '测评名称', '补录成绩', '测评日期', '补录原因', '来源', '提交时间', '状态'],
    records.value.map(r => [
      r.code,
      r.studentName,
      r.studentNo,
      r.schoolName,
      r.className || '—',
      r.subject,
      r.paperName,
      r.score == null ? '待录入' : r.score.toFixed(1),
      r.examDate,
      r.reason,
      sourceLabel(r.sourceRole),
      r.createdAt,
      statusMeta(r.status).label
    ])
  )
  toast('补录台账已导出')
}

onMounted(async () => {
  await loadRefs()
})
onBeforeUnmount(() => {})
</script>

<style scoped>
.c-kpi-grid.four { grid-template-columns: repeat(4, 1fr); }
.backfill-layout {
  display: grid;
  grid-template-columns: 352px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.panel-card {
  padding: 16px 18px 18px;
  border: 1px solid #ece4d6;
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf8 0%, #fbf8f2 100%);
  box-shadow: 0 10px 26px rgba(82, 70, 55, 0.05);
}
.form-card { position: sticky; top: 78px; }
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
.form-stack { display: flex; flex-direction: column; gap: 14px; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.submit { margin-top: 2px; }
.form-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  font-size: 11.5px;
  line-height: 1.65;
  color: #8b8578;
}
.form-note svg { flex: none; margin-top: 1px; color: #5b6e9e; }
.record-head { align-items: center; }
.record-head .c-search { width: 220px; }
.school-strip {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 14px;
  margin-bottom: 4px;
  border-bottom: 1px dashed #e6ded0;
}
.school-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 132px;
  padding: 8px 12px;
  border: 1px solid #e6ded0;
  border-radius: 12px;
  background: #fffdf8;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.16s;
}
.school-chip b { font-size: 12.5px; font-weight: 600; color: #3a4356; }
.school-chip em { font-size: 11px; font-style: normal; color: #8b8578; }
.school-chip:hover { border-color: #c9bda6; }
.school-chip.active {
  border-color: rgba(111, 148, 126, 0.55);
  background: #f2f7f3;
  box-shadow: 0 0 0 3px rgba(111, 148, 126, 0.1);
}
.school-chip.active b { color: #4f7560; }
.row-click { cursor: pointer; }
.school-cell { max-width: 170px; font-size: 12px; line-height: 1.5; }
.time-cell { font-size: 11.5px; white-space: nowrap; }
.score {
  font-size: 14px;
  font-weight: 700;
  color: #5b6e9e;
  font-variant-numeric: tabular-nums;
}
.source-tag {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 11.5px;
  white-space: nowrap;
}
.source-tag.student { background: #fbf1f2; color: #b56476; }
.source-tag.teacher { background: #eef2f8; color: #5b6e9e; }
.source-tag.school { background: #edf4ef; color: #5b7f68; }
.confirm-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.75;
  color: #4e5969;
}
.confirm-text .hl { color: #5b6e9e; font-size: 15px; }
.confirm-list {
  list-style: none;
  margin: 14px 0 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fbf8f2;
  border: 1px solid #ece4d6;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.confirm-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  font-size: 12.5px;
}
.confirm-list span { color: #8b8578; }
.confirm-list b { font-weight: 500; color: #3a4356; text-align: right; }
@media (max-width: 1180px) {
  .backfill-layout { grid-template-columns: 1fr; }
  .form-card { position: static; }
  .c-kpi-grid.four { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 760px) {
  .record-head { flex-direction: column; align-items: stretch; }
  .record-head .c-search { width: 100%; }
  .c-kpi-grid.four { grid-template-columns: 1fr; }
}
</style>

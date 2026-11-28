<template>
  <div class="c-page">
    <header class="c-page-head">
      <div>
        <h2>组卷管理</h2>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <div class="actions">
        <button class="c-btn outline" @click="openCreate('manual')">
          <AppIcon name="edit" :size="16" />手动组卷
        </button>
        <button class="c-btn primary" @click="openCreate('auto')">
          <AppIcon name="spark" :size="16" />智能组卷
        </button>
      </div>
    </header>

    <section class="c-card">
      <div class="c-tabs">
        <button
          v-for="tab in tabOptions"
          :key="tab.key"
          class="c-tab"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          {{ tab.name }}<span class="count">{{ tab.count }}</span>
        </button>
      </div>

      <div class="c-toolbar">
        <label class="c-search">
          <AppIcon name="search" :size="15" />
          <input v-model="keyword" class="c-input" placeholder="搜索试卷名称或创建人" />
        </label>
        <select v-model="subjectFilter" class="c-select">
          <option value="">全部学科</option>
          <option v-for="s in subjects" :key="s">{{ s }}</option>
        </select>
        <select v-model="gradeFilter" class="c-select">
          <option value="">全部年级</option>
          <option v-for="g in gradeOptions" :key="g">{{ g }}</option>
        </select>
        <div class="spacer" />
        <span class="c-muted">共 {{ filtered.length }} 份试卷</span>
      </div>

      <p v-if="loading" class="c-status">试卷加载中…</p>
      <p v-else-if="error" class="c-status error">试卷加载失败：{{ error }}</p>

      <div v-if="filtered.length" class="c-table-wrap">
        <table class="c-table">
          <thead>
            <tr>
              <th>试卷名称</th>
              <th>年级</th>
              <th>类型</th>
              <th>限时</th>
              <th>题量</th>
              <th>总分</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filtered" :key="p.id">
              <td>
                <div class="c-cell-main">
                  <span class="paper-icon" :class="p.subject === '音乐' ? 'blue' : 'pink'">
                    <AppIcon :name="p.subject === '音乐' ? 'music' : 'palette'" :size="17" />
                  </span>
                  <div>
                    <div class="c-cell-name">{{ p.name }}</div>
                    <div class="c-cell-sub">{{ p.creatorName }} · {{ p.subject }}测评</div>
                  </div>
                </div>
              </td>
              <td>{{ p.grade }}</td>
              <td>{{ p.ptypeLabel }}</td>
              <td class="c-num">{{ p.duration ? p.duration + ' 分钟' : '—' }}</td>
              <td class="c-num">{{ p.questionCount }} 题</td>
              <td class="c-num">{{ p.totalScore }} 分</td>
              <td>
                <span class="c-tag" :class="statusTone(p.status)">
                  <i class="c-dot" />{{ statusLabel(p.status) }}
                </span>
              </td>
              <td class="c-muted c-num">{{ p.createdAt }}</td>
              <td>
                <div class="c-row-actions">
                  <button class="c-link-btn" @click="openView(p)">查看</button>
                  <!-- 编辑下拉 -->
                  <div class="c-inline-menu" :class="{ open: openMenu?.rowId === p.id && openMenu.kind === 'edit' }">
                    <button class="c-link-btn muted" @click.stop="toggleMenu(p.id, 'edit')">
                      编辑<span class="caret">▾</span>
                    </button>
                    <div v-if="openMenu?.rowId === p.id && openMenu.kind === 'edit'" class="c-menu-pop" @click.stop>
                      <button class="c-menu-item" @click="openPicker(p); closeMenu()">编辑试题</button>
                      <button class="c-menu-item" @click="openEdit(p); closeMenu()">编辑信息</button>
                    </div>
                  </div>
                  <!-- 下载下拉 -->
                  <div class="c-inline-menu" :class="{ open: openMenu?.rowId === p.id && openMenu.kind === 'dl' }">
                    <button class="c-link-btn muted" @click.stop="toggleMenu(p.id, 'dl')">
                      下载<span class="caret">▾</span>
                    </button>
                    <div v-if="openMenu?.rowId === p.id && openMenu.kind === 'dl'" class="c-menu-pop" @click.stop>
                      <button class="c-menu-item" @click="downloadPaper(p); closeMenu()">下载试卷</button>
                      <button class="c-menu-item" @click="downloadAnswers(p); closeMenu()">下载答案</button>
                      <button class="c-menu-item" :disabled="materialsBusy" @click="downloadMaterials(p); closeMenu()">
                        {{ materialsBusy ? '打包中…' : (p.subject === '音乐' ? '下载音频材料' : '下载图片材料') }}
                      </button>
                    </div>
                  </div>
                  <button class="c-link-btn danger" @click="askDelete(p)">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="!loading" class="c-empty">
        <AppIcon name="paper" :size="38" />
        暂无符合条件的试卷，试试新建一份吧
      </div>
    </section>

    <BaseModal v-model="formOpen" :title="editingId ? '编辑试卷' : '创建测评试卷'" :subtitle="formSubtitle" width="680px">
      <div class="c-form-grid">
        <div class="c-field full">
          <label>试卷名称<span class="req">*</span></label>
          <input v-model="form.name" class="c-input" placeholder="如：2026 年秋季八年级音乐测评卷" />
        </div>
        <div class="c-field full">
          <label>测评学科</label>
          <div class="c-segmented">
            <button
              v-for="s in subjects"
              :key="s"
              class="item"
              :class="{ active: form.subject === s }"
              @click="form.subject = s"
            >{{ s }}</button>
          </div>
        </div>
        <div class="c-field">
          <label>适用年级</label>
          <select v-model="form.grade" class="c-select">
            <option v-for="g in gradeOptions" :key="g">{{ g }}</option>
          </select>
        </div>
        <div class="c-field">
          <label>试卷类型</label>
          <select v-model="form.ptype" class="c-select">
            <option value="practice">练习</option>
            <option value="formal">正式测评</option>
          </select>
        </div>
        <div class="c-field">
          <label>限时（分钟）</label>
          <input v-model.number="form.duration" type="number" min="0" class="c-input" />
        </div>
        <div class="c-field full">
          <label>组卷方式</label>
          <div class="c-segmented">
            <button class="item" :class="{ active: form.mode === '自动组卷' }" @click="form.mode = '自动组卷'">自动组卷</button>
            <button class="item" :class="{ active: form.mode === '手动组卷' }" @click="form.mode = '手动组卷'">手动组卷</button>
          </div>
        </div>
        <div class="c-field">
          <label>题目数量</label>
          <input v-model.number="form.questionCount" type="number" min="5" max="60" class="c-input" />
        </div>
        <div class="c-field">
          <label>预计总分</label>
          <div class="score-preview">{{ previewScore }} <span>分</span></div>
        </div>
        <div class="c-field full">
          <div class="mode-hint">
            <AppIcon :name="form.mode === '自动组卷' ? 'spark' : 'list'" :size="16" />
            <span v-if="form.mode === '自动组卷'">
              系统将按题型比例从{{ roleName }}题库中自动抽取 {{ form.questionCount || 0 }} 道题；若题库题量不足会提示具体原因。
            </span>
            <span v-else>
              保存后进入“选题赋分”，可从{{ roleName }}题库中逐题挑选并自由赋分。
            </span>
          </div>
        </div>
      </div>
      <template #footer>
        <button class="c-btn ghost" @click="formOpen = false">取消</button>
        <button v-if="editingId" class="c-btn outline" @click="editPaperQuestions">编辑试题</button>
        <button class="c-btn primary" :disabled="saving" @click="saveForm">{{ saving ? '保存中…' : '保存' }}</button>
      </template>
    </BaseModal>

    <BaseModal v-model="viewOpen" :title="current?.name || '试卷详情'" subtitle="试卷信息与试题预览" width="780px">
      <template v-if="current">
        <div class="paper-meta">
          <div v-for="item in paperMeta" :key="item.label" class="meta-item">
            <span>{{ item.label }}</span>
            <b>{{ item.value }}</b>
          </div>
        </div>

        <div class="question-head">
          <h4>试题预览</h4>
          <span class="c-muted">展示前 {{ current.questions.length }} 题 · 共 {{ current.questionCount }} 题</span>
        </div>
        <div v-if="viewLoading" class="c-empty slim">试题加载中…</div>
        <ul v-else class="question-list">
          <li v-for="q in current.questions" :key="q.no">
            <div class="q-top">
              <span class="q-no">{{ q.no }}</span>
              <span class="c-tag blue">{{ q.type }}</span>
              <span class="c-tag" :class="difficultyTag(q.difficulty)">{{ q.difficulty }}</span>
              <span class="c-tag amber">{{ q.score }} 分</span>
            </div>
            <p class="q-stem">{{ q.stem }}</p>
            <div v-if="q.options.length" class="q-options">
              <span v-for="opt in q.options" :key="opt">{{ opt }}</span>
            </div>
            <p class="q-answer">答案：{{ q.answer }}　·　解析：{{ q.analysis }}</p>
          </li>
        </ul>
      </template>
      <template #footer>
        <button class="c-btn ghost" @click="downloadPaper(current)">下载试卷</button>
        <button class="c-btn ghost" :disabled="materialsBusy" @click="downloadMaterials(current)">
          {{ materialsBusy ? '打包中…' : (current?.subject === '音乐' ? '下载音频材料' : '下载图片材料') }}
        </button>
        <button class="c-btn outline" @click="downloadAnswers(current)">下载答案</button>
        <button class="c-btn outline" @click="openPicker(current)">编辑试题</button>
        <button v-if="current?.status === 'draft'" class="c-btn primary" @click="goPublish">
          发布该测评
        </button>
        <button v-else class="c-btn soft" @click="goPublish">再发布一次</button>
      </template>
    </BaseModal>

    <BaseModal v-model="pickOpen" title="编辑试题" :subtitle="pickSubtitle" width="1040px">
      <div class="pick-grid">
        <section class="pick-pane">
          <div class="pick-pane-head">
            <b>{{ bankFromPapers ? '可复用题目' : '题库选题' }}</b>
            <span v-if="bankLoading" class="c-muted loading">
              <AppIcon name="refresh" :size="12" class="spin" />题库加载中…
            </span>
            <span v-else class="c-muted">共 {{ bankCount }} 道可选</span>
          </div>
          <div v-if="bankNote" class="pick-note">{{ bankNote }}</div>
          <div class="pick-filters">
            <select v-model="bankFilters.subject" class="c-select">
              <option value="">全部学科</option>
              <option v-for="s in subjects" :key="s">{{ s }}</option>
            </select>
            <select v-model="bankFilters.grade" class="c-select">
              <option value="">全部年级</option>
              <option v-for="g in bankGradeOptions" :key="g">{{ g }}</option>
            </select>
            <select v-model="bankFilters.difficulty" class="c-select">
              <option value="">全部难度</option>
              <option v-for="d in difficultyLevels" :key="d">{{ d }}</option>
            </select>
            <select v-model="bankFilters.type" class="c-select">
              <option value="">全部题型</option>
              <option v-for="t in questionTypes" :key="t">{{ t }}</option>
            </select>
          </div>
          <input v-model="bankFilters.keyword" class="c-input pick-search" placeholder="搜索题干关键词" />
          <div class="pick-list">
            <article v-for="q in filteredBank" :key="q.id" class="pick-q">
              <div class="pick-q-top">
                <span class="c-tag blue">{{ q.type }}</span>
                <span class="c-tag" :class="difficultyTag(q.difficulty)">{{ q.difficulty }}</span>
                <span class="c-muted">{{ q.subject }} · {{ q.grade }}</span>
              </div>
              <p class="pick-stem">{{ q.stem }}</p>
              <div class="pick-q-foot">
                <span class="c-muted">建议 {{ q.score }} 分</span>
                <button class="c-btn soft sm" :disabled="isPicked(q.id)" @click="addQuestion(q)">
                  {{ isPicked(q.id) ? '已加入' : '加入' }}
                </button>
              </div>
            </article>
            <div v-if="bankLoading" class="c-empty slim">题库加载中，请稍候…</div>
            <div v-else-if="!filteredBank.length" class="c-empty slim">没有符合条件的题目</div>
          </div>
          <div v-if="!bankFromPapers && bankTotalPages > 1" class="pick-pager">
            <button class="c-btn ghost sm" :disabled="bankLoading || bankPage <= 1" @click="gotoBankPage(bankPage - 1)">
              上一页
            </button>
            <span class="c-muted">第 {{ bankPage }} / {{ bankTotalPages }} 页</span>
            <button
              class="c-btn ghost sm"
              :disabled="bankLoading || bankPage >= bankTotalPages"
              @click="gotoBankPage(bankPage + 1)"
            >
              下一页
            </button>
          </div>
        </section>

        <section class="pick-pane">
          <div class="pick-pane-head">
            <b>已选题目（{{ pickedQuestions.length }}）</b>
            <span>合计 <b class="pick-total">{{ pickedScoreSum }}</b> 分</span>
          </div>
          <div class="pick-list">
            <article v-for="(q, i) in pickedQuestions" :key="q.id" class="pick-q picked">
              <div class="pick-q-top">
                <span class="pick-no">{{ i + 1 }}</span>
                <span class="c-tag blue">{{ q.type }}</span>
                <span class="c-tag" :class="difficultyTag(q.difficulty)">{{ q.difficulty }}</span>
              </div>
              <p class="pick-stem">{{ q.stem }}</p>
              <div class="pick-q-foot">
                <label class="score-field">
                  分值
                  <input v-model.number="q.score" type="number" min="0" step="0.5" />
                  分
                </label>
                <div class="pick-ops">
                  <button type="button" :disabled="i === 0" title="上移" @click="movePicked(i, -1)">↑</button>
                  <button type="button" :disabled="i === pickedQuestions.length - 1" title="下移" @click="movePicked(i, 1)">↓</button>
                  <button type="button" class="danger" title="移除" @click="pickedQuestions.splice(i, 1)">×</button>
                </div>
              </div>
            </article>
            <div v-if="!pickedQuestions.length" class="c-empty slim">从左侧题库加入题目</div>
          </div>
        </section>
      </div>
      <template #footer>
        <span class="pick-foot-hint">可按学科、年级、难度、题型筛选；每道题的分值可自由修改</span>
        <button class="c-btn ghost" @click="pickOpen = false">取消</button>
        <button class="c-btn primary" :disabled="saving" @click="savePicked">
          {{ saving ? '保存中…' : '保存题目与分值' }}
        </button>
      </template>
    </BaseModal>

    <BaseModal v-model="confirmOpen" title="删除试卷" width="420px">
      <p class="confirm-text">
        确定要删除「{{ deleteTarget?.name }}」吗？删除后该试卷不可恢复，已发布的测评记录不受影响。
      </p>
      <template #footer>
        <button class="c-btn ghost" @click="confirmOpen = false">取消</button>
        <button class="c-btn danger" :disabled="saving" @click="confirmDelete">确认删除</button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../../components/AppIcon.vue'
import BaseModal from '../../components/BaseModal.vue'
import { toast } from '../../data/toast'
import { db, grades as fallbackGrades, subjects, downloadText } from '../../data/consoleData'
import { api } from '@/api'

const props = defineProps({ role: { type: String, default: 'school' } })
const emit = defineEmits(['navigate'])

const roleName = computed(() => (props.role === 'school' ? '学校' : props.role === 'district' ? '区县' : '市州'))

const subtitle = computed(
  () =>
    ({
      school:
        '维护学校级测评试卷，支持自动/手动组卷、试题解析查看与音视频材料下载',
      district: '统筹区县级测评试卷，可复用同一套组卷模板向辖区内学校下发',
      city: '管理市州级统考试卷，支持按区县、学校逐级发布与复用'
    })[props.role]
)

const qtypeLabels = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  fill: '填空题',
  short: '简答题',
  listening: '听力题',
  sight: '视唱识谱题'
}
const diffLabels = { easy: '简单', medium: '中等', hard: '困难' }
const ptypeLabels = { practice: '练习', formal: '正式测评', final: '期末大测评' }
const statusLabels = { draft: '草稿', published: '已发布', closed: '已结束' }
const difficultyLevels = ['简单', '中等', '困难']
// 组卷仅支持「单选题 + 判断题」两种题型
const questionTypes = ['单选题', '判断题']

const activeTab = ref('all')
const keyword = ref('')
const subjectFilter = ref('')
const gradeFilter = ref('')
const formOpen = ref(false)
const viewOpen = ref(false)
const confirmOpen = ref(false)
const editingId = ref(null)
const editingPaper = ref(null)
const current = ref(null)
const deleteTarget = ref(null)
const form = reactive({})

const papers = ref([])
const courses = ref([])
const loading = ref(false)
const error = ref('')
const saving = ref(false)
const viewLoading = ref(false)

const pickOpen = ref(false)
const pickTarget = ref(null)
const pickedQuestions = ref([])
const bank = ref([])
const bankLoaded = ref(false)
const bankLoading = ref(false)
const bankFromPapers = ref(false)
const bankNote = ref('')
const bankTotal = ref(0)
const bankPage = ref(1)
const bankPageSize = 20
const bankFilters = reactive({ subject: '', grade: '', difficulty: '', type: '', keyword: '' })
const bankReqSeq = { n: 0 }
let bankKeywordTimer = null
const materialsBusy = ref(false)

// 行内下拉菜单（编辑 / 下载）状态
const openMenu = ref(null)
function toggleMenu(rowId, kind) {
  if (openMenu.value?.rowId === rowId && openMenu.value?.kind === kind) {
    openMenu.value = null
  } else {
    openMenu.value = { rowId, kind }
  }
}
function closeMenu() { openMenu.value = null }
function onDocClick() { closeMenu() }
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

const subjectLabels = { music: '音乐', art: '美术' }
function subjectName(code) {
  if (!code) return ''
  if (subjectLabels[code]) return subjectLabels[code]
  const course = courses.value.find(c => String(c.id) === String(code) || c.code === code)
  return subjectLabels[course?.code] || course?.name || (typeof code === 'string' ? code : '')
}
function subjectCode(name) {
  const course = courses.value.find(c => c.name === name)
  return subjectLabels[course?.code] ? course.code : ({ '音乐': 'music', '美术': 'art' }[name] || 'music')
}
function ptypeLabel(code) {
  return ptypeLabels[code] || code || '—'
}
function statusLabel(s) {
  return statusLabels[s] || s || '草稿'
}
function statusTone(s) {
  if (s === 'published') return 'green'
  if (s === 'closed') return 'blue'
  return 'amber'
}

// 后端年级字典，失败时降级 consoleData 硬编码
const grades = ref([...fallbackGrades])
onMounted(async () => {
  try {
    const res = await api.exam.grades()
    if (Array.isArray(res) && res.length) grades.value = res
  } catch { /* 用 fallbackGrades 兜底 */ }
})

const gradeOptions = computed(() => {
  const set = new Set(grades.value)
  papers.value.forEach(p => p.grade && p.grade !== '—' && set.add(p.grade))
  return [...set]
})
const bankGradeOptions = computed(() => {
  const set = new Set(grades.value)
  bank.value.forEach(q => q.grade && q.grade !== '—' && set.add(q.grade))
  return [...set]
})

function mapPaper(p) {
  return {
    id: p.id,
    name: p.title,
    subject: subjectName(p.subject),
    subjectCode: p.subject,
    grade: p.grade || '—',
    ptype: p.ptype || 'practice',
    ptypeLabel: ptypeLabel(p.ptype),
    duration: Number(p.duration) || 0,
    mode: ptypeLabel(p.ptype),
    difficulty: '—',
    questionCount: p.question_count ?? 0,
    totalScore: p.total_score ?? 0,
    status: p.status || 'draft',
    creator: p.creator,
    creatorName: p.creator_name || (typeof p.creator === 'string' ? p.creator : '') || '—',
    createdAt: (p.created_at || '').slice(0, 10),
    questions: []
  }
}

function mapQuestion(q, scoreOverride) {
  if (!q) {
    return { id: null, type: '—', difficulty: '—', subject: '—', grade: '—', stem: '', score: 0, options: [], answer: '（无）', analysis: '（暂无解析）' }
  }
  return {
    id: q.id,
    type: qtypeLabels[q.qtype] || q.qtype,
    qtype: q.qtype,
    difficulty: diffLabels[q.difficulty] || q.difficulty || '中等',
    difficultyCode: q.difficulty,
    subject: subjectName(q.course) || q.course_name || '—',
    grade: q.grade || '—',
    stem: q.stem,
    score: Number(scoreOverride ?? q.score ?? 1) || 0,
    options: (q.options || []).map(o => (typeof o === 'string' ? o : `${o.key}. ${o.text}`)),
    answer: q.answer || '（无）',
    analysis: q.analysis || '（暂无解析）',
    resources: q.resources || []
  }
}

async function loadCourses() {
  try {
    const res = await api.questionbank.courses()
    courses.value = res?.list || []
  } catch { courses.value = [] }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await api.exam.papers({ page_size: 100 })
    papers.value = (res?.list || []).map(mapPaper).sort((a, b) => b.id - a.id)
  } catch (e) {
    error.value = e.message || '请求失败'
    papers.value = []
  } finally {
    loading.value = false
  }
}

watch(
  () => props.role,
  () => {
    activeTab.value = 'all'
    keyword.value = ''
    subjectFilter.value = ''
    gradeFilter.value = ''
    bankLoaded.value = false
    bankLoading.value = false
    bank.value = []
    bankTotal.value = 0
    bankPage.value = 1
    load()
  }
)

const tabOptions = computed(() => [
  { key: 'all', name: '全部试卷', count: papers.value.length },
  { key: 'draft', name: '草稿', count: papers.value.filter(p => p.status === 'draft').length },
  {
    key: 'published',
    name: '已发布',
    count: papers.value.filter(p => p.status === 'published' || p.status === 'closed').length
  }
])

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return papers.value
    .filter(p => {
      if (activeTab.value === 'draft' && p.status !== 'draft') return false
      if (activeTab.value === 'published' && !['published', 'closed'].includes(p.status)) return false
      if (subjectFilter.value && p.subject !== subjectFilter.value) return false
      if (gradeFilter.value && p.grade !== gradeFilter.value) return false
      if (kw && !`${p.name} ${p.creatorName}`.toLowerCase().includes(kw)) return false
      return true
    })
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
})

const paperMeta = computed(() => {
  if (!current.value) return []
  const p = current.value
  return [
    { label: '学科', value: p.subject },
    { label: '年级', value: p.grade },
    { label: '类型', value: p.ptypeLabel },
    { label: '限时', value: p.duration ? `${p.duration} 分钟` : '—' },
    { label: '题量 / 总分', value: `${p.questionCount} 题 / ${p.totalScore} 分` },
    { label: '创建人', value: p.creatorName },
    { label: '状态', value: statusLabel(p.status) },
    { label: '创建时间', value: p.createdAt }
  ]
})

const formSubtitle = computed(() =>
  editingId.value ? '修改试卷信息不会影响已发布的测评记录' : `当前身份：${roleName.value}端 · 试卷将保存在${roleName.value}级题库`
)

const previewScore = computed(() => {
  const count = Number(form.questionCount) || 0
  const each = form.subject === '音乐' ? 2 : 4
  return count * each
})

const pickSubtitle = computed(() =>
  pickTarget.value
    ? `${pickTarget.value.name} · ${bankFromPapers.value ? '从已有试卷复用题目并逐题赋分' : '可从题库增删题目、调整顺序并逐题赋分'}`
    : ''
)

// 题库模式下列表已由服务端筛选/分页，前端不再二次过滤；回退到“复用已有试卷”时才在本地过滤
const filteredBank = computed(() => {
  if (!bankFromPapers.value) return bank.value
  const kw = bankFilters.keyword.trim().toLowerCase()
  return bank.value.filter(q => {
    if (bankFilters.subject && q.subject !== bankFilters.subject) return false
    if (bankFilters.grade && q.grade !== bankFilters.grade) return false
    if (bankFilters.difficulty && q.difficulty !== bankFilters.difficulty) return false
    if (bankFilters.type && q.type !== bankFilters.type) return false
    if (kw && !String(q.stem || '').toLowerCase().includes(kw)) return false
    return true
  })
})
const bankCount = computed(() =>
  bankFromPapers.value ? filteredBank.value.length : bankTotal.value
)
const bankTotalPages = computed(() =>
  Math.max(1, Math.ceil(bankTotal.value / bankPageSize))
)
const pickedIds = computed(() => new Set(pickedQuestions.value.map(q => q.id)))
const pickedScoreSum = computed(() =>
  pickedQuestions.value.reduce((s, q) => s + (Number(q.score) || 0), 0)
)

function isPicked(id) {
  return pickedIds.value.has(id)
}

// 试卷详情内嵌完整题目（PAPER_ROLES 可读），用于学校/区县/市州角色复用已有试卷里的题目
async function loadPoolFromPapers() {
  const res = await api.exam.papers({ page_size: 30 })
  const list = res?.list || []
  const seen = new Set()
  const pool = []
  for (let i = 0; i < list.length; i += 6) {
    const chunk = list.slice(i, i + 6)
    const details = await Promise.allSettled(chunk.map(p => api.exam.paperDetail(p.id)))
    details.forEach(r => {
      if (r.status !== 'fulfilled') return
      ;(r.value?.paper_questions || []).forEach(pq => {
        const q = pq?.question
        if (!q?.id || seen.has(q.id)) return
        seen.add(q.id)
        pool.push(mapQuestion(q, pq.score))
      })
    })
  }
  return pool
}

const difficultyCodes = { 简单: 'easy', 中等: 'medium', 困难: 'hard' }
const typeCodes = {
  单选题: 'single',
  多选题: 'multiple',
  判断题: 'judge',
  填空题: 'fill',
  简答题: 'short',
  听力题: 'listening',
  视唱识谱题: 'sight'
}

// 题库量大时接口响应明显变慢（约 0.5 秒/10 条），因此筛选条件交给服务端、列表按页拉取，
// 否则弹窗会长时间显示“共 0 道可选”，让人误以为题库为空。
async function loadBank(page = 1) {
  bankLoading.value = true
  const seq = ++bankReqSeq.n
  const params = { status: 'approved', page_size: bankPageSize, page }
  if (bankFilters.subject === '音乐' || bankFilters.subject === '美术') {
    params.subject = subjectCode(bankFilters.subject)
  }
  if (bankFilters.grade) params.grade = bankFilters.grade
  if (bankFilters.difficulty) params.difficulty = difficultyCodes[bankFilters.difficulty]
  if (bankFilters.type) params.qtype = typeCodes[bankFilters.type]
  const kw = bankFilters.keyword.trim()
  if (kw) params.search = kw

  try {
    const res = await api.questionbank.questions(params)
    if (seq !== bankReqSeq.n) return
    bank.value = (res?.list || []).map(q => mapQuestion(q))
    bankTotal.value = Number(res?.total) || bank.value.length
    bankPage.value = page
    bankFromPapers.value = false
    bankNote.value = ''
    bankLoaded.value = true
  } catch (e) {
    if (seq !== bankReqSeq.n) return
    if (bankLoaded.value && !bankFromPapers.value) {
      // 翻页/改筛选失败时保留当前列表，仅提示
      bankNote.value = '题目加载失败，请重试：' + (e.message || '未知错误')
    } else {
      // 题库接口异常时，回退到已有试卷复用题目
      try {
        bank.value = await loadPoolFromPapers()
        bankTotal.value = bank.value.length
        bankFromPapers.value = true
        bankNote.value =
          '当前无法读取题库（无权限或接口异常），下面展示可从已有试卷复用的题目；如需抽取全新题目，请使用「自动组卷」。'
        bankLoaded.value = true
      } catch (err) {
        bankNote.value = '题目加载失败：' + (err.message || '未知错误')
      }
    }
  } finally {
    if (seq === bankReqSeq.n) bankLoading.value = false
  }
}

function gotoBankPage(page) {
  const next = Math.min(Math.max(1, page), bankTotalPages.value)
  if (next === bankPage.value && !bankLoading.value) return
  loadBank(next)
}

// 同步侦测：openPicker 重置筛选时 pickOpen 尚未打开，可避免重复发起首批请求
watch(
  [() => bankFilters.subject, () => bankFilters.grade, () => bankFilters.difficulty, () => bankFilters.type],
  () => {
    if (!pickOpen.value) return
    loadBank(1)
  },
  { flush: 'sync' }
)
watch(
  () => bankFilters.keyword,
  () => {
    if (!pickOpen.value) return
    clearTimeout(bankKeywordTimer)
    bankKeywordTimer = setTimeout(() => loadBank(1), 400)
  },
  { flush: 'sync' }
)

async function openPicker(paper) {
  if (!paper) return
  pickTarget.value = paper
  pickedQuestions.value = []
  bankFilters.subject = paper.subject || ''
  bankFilters.grade = ''
  bankFilters.difficulty = ''
  bankFilters.type = ''
  bankFilters.keyword = ''
  bankPage.value = 1
  pickOpen.value = true
  await loadBank(1)
  try {
    const detail = await api.exam.paperDetail(paper.id)
    pickedQuestions.value = (detail?.paper_questions || [])
      .slice()
      .sort((a, b) => (a.sort || 0) - (b.sort || 0))
      .map(pq => mapQuestion(pq.question, pq.score))
      .filter(q => q.id)
    paper.questionCount = pickedQuestions.value.length || paper.questionCount
  } catch (e) {
    toast('已选题目加载失败：' + (e.message || '未知错误'), 'error')
  }
}

function addQuestion(q) {
  if (isPicked(q.id)) return
  pickedQuestions.value.push({ ...q, score: Number(q.score) || 0 })
}

function editPaperQuestions() {
  if (!editingPaper.value) return
  formOpen.value = false
  openPicker(editingPaper.value)
}

function movePicked(index, dir) {
  const j = index + dir
  if (j < 0 || j >= pickedQuestions.value.length) return
  const arr = pickedQuestions.value
  ;[arr[index], arr[j]] = [arr[j], arr[index]]
}

async function savePicked() {
  if (!pickTarget.value) return
  if (!pickedQuestions.value.length) return toast('请至少选择一道题', 'error')
  const invalid = pickedQuestions.value.find(
    q => !Number.isFinite(Number(q.score)) || Number(q.score) < 0
  )
  if (invalid) return toast('每道题的分值需为不小于 0 的数字', 'error')

  saving.value = true
  try {
    await api.exam.paperDraft(
      pickTarget.value.id,
      pickedQuestions.value.map(q => ({ question_id: q.id, score: Number(q.score) }))
    )
    pickOpen.value = false
    toast('题目与分值已保存')
    await load()
  } catch (e) {
    toast('保存失败：' + (e.message || '未知错误'), 'error')
  } finally {
    saving.value = false
  }
}

function difficultyTag(level) {
  if (level === '简单') return 'green'
  if (level === '困难' || level === '较难') return 'red'
  return 'amber'
}

function openCreate(mode) {
  editingId.value = null
  editingPaper.value = null
  Object.keys(form).forEach(k => delete form[k])
  Object.assign(form, {
    name: '',
    subject: '音乐',
    grade: '八年级',
    ptype: 'formal',
    duration: 45,
    mode: mode === 'manual' ? '手动组卷' : '自动组卷',
    questionCount: 30
  })
  formOpen.value = true
}

function openEdit(paper) {
  editingId.value = paper.id
  editingPaper.value = paper
  Object.keys(form).forEach(k => delete form[k])
  Object.assign(form, {
    name: paper.name,
    subject: paper.subject,
    grade: paper.grade === '—' ? '' : paper.grade,
    ptype: paper.ptype,
    duration: paper.duration,
    mode: paper.mode,
    questionCount: paper.questionCount
  })
  formOpen.value = true
}

function buildAutoConfig(n) {
  const plan = [
    { qtype: 'single', ratio: 0.6 },
    { qtype: 'judge', ratio: 0.4 }
  ]
  const cfg = []
  let remaining = n
  plan.forEach((item, i) => {
    const count = i === plan.length - 1 ? remaining : Math.round(n * item.ratio)
    if (count > 0) {
      cfg.push({ qtype: item.qtype, count, difficulty: 'medium' })
      remaining -= count
    }
  })
  return cfg
}

async function saveForm() {
  if (!form.name?.trim()) return toast('请填写试卷名称', 'error')
  const count = Number(form.questionCount)
  if (!count || count < 5 || count > 60) return toast('题目数量需在 5 - 60 之间', 'error')

  const body = {
    title: form.name.trim(),
    subject: subjectCode(form.subject),
    ptype: form.ptype || 'practice',
    grade: form.grade || '',
    duration: Number(form.duration) || 0,
    total_score: previewScore.value,
    level: props.role
  }

  saving.value = true
  try {
    if (editingId.value) {
      await api.exam.papersUpdate(editingId.value, body)
      formOpen.value = false
      toast('试卷信息已更新')
      await load()
    } else if (form.mode === '自动组卷') {
      await api.exam.papersAutoGenerate({
        ...body,
        qtype_config: buildAutoConfig(count)
      })
      formOpen.value = false
      bankLoaded.value = false
      toast('智能组卷成功，试卷已保存为草稿')
      await load()
    } else {
      const created = await api.exam.papersCreate(body)
      formOpen.value = false
      toast('试卷已保存为草稿，请挑选题目')
      await load()
      const paper = papers.value.find(p => p.id === created?.id)
      if (paper) await openPicker(paper)
    }
  } catch (e) {
    toast('保存失败：' + (e.message || '未知错误'), 'error')
  } finally {
    saving.value = false
  }
}

async function openView(paper) {
  if (!paper) return
  current.value = { ...paper, questions: paper.questions || [] }
  viewOpen.value = true
  if (current.value.questions.length) return
  viewLoading.value = true
  try {
    const detail = await api.exam.paperDetail(paper.id)
    current.value.questions = (detail?.paper_questions || [])
      .slice()
      .sort((a, b) => (a.sort || 0) - (b.sort || 0))
      .map((pq, i) => ({ ...mapQuestion(pq.question, pq.score), no: i + 1 }))
    current.value.questionCount = current.value.questions.length || current.value.questionCount
  } catch (e) {
    toast('试卷详情加载失败：' + (e.message || '未知错误'), 'error')
  } finally {
    viewLoading.value = false
  }
}

async function paperQuestions(paper) {
  if (paper?.questions?.length) return paper.questions
  const detail = await api.exam.paperDetail(paper.id)
  return (detail?.paper_questions || [])
    .slice()
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
    .map((pq, i) => ({ ...mapQuestion(pq.question, pq.score), no: i + 1 }))
}

async function downloadPaper(paper) {
  if (!paper) return
  try {
    const list = await paperQuestions(paper)
    const lines = [
      `${paper.name} · 试卷内容`,
      `学科：${paper.subject}　年级：${paper.grade}　类型：${paper.ptypeLabel}　题量：${paper.questionCount}　总分：${paper.totalScore}`,
      ''
    ]
    list.forEach((q, i) => {
      lines.push(`${q.no ?? i + 1}. [${q.type} / ${q.difficulty}] ${q.stem}`)
      if (q.options?.length) q.options.forEach(opt => lines.push(`  ${opt}`))
      lines.push('')
    })
    downloadText(`${paper.name}-试卷内容.txt`, lines.join('\n'))
    toast('试卷内容已开始下载')
  } catch (e) {
    toast('试卷下载失败：' + (e.message || '未知错误'), 'error')
  }
}

async function downloadAnswers(paper) {
  if (!paper) return
  try {
    await api.exam.downloadFile(api.exam.paperAnswersUrl(paper.id), `${paper.name}-参考答案.txt`)
    toast('参考答案已开始下载')
  } catch (e) {
    toast('答案下载失败：' + (e.message || '未知错误'), 'error')
  }
}

async function downloadMaterials(paper) {
  if (!paper || materialsBusy.value) return
  materialsBusy.value = true
  try {
    await api.exam.downloadFile(api.exam.paperMaterialsUrl(paper.id), `${paper.name}-材料.zip`)
    toast('音频/图片材料已开始下载')
  } catch (e) {
    toast('材料下载失败：' + (e.message || '未知错误'), 'error')
  } finally {
    materialsBusy.value = false
  }
}

function askDelete(paper) {
  deleteTarget.value = paper
  confirmOpen.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  saving.value = true
  try {
    await api.exam.papersDelete(deleteTarget.value.id)
    confirmOpen.value = false
    if (current.value?.id === deleteTarget.value.id) viewOpen.value = false
    toast('试卷已删除')
    await load()
  } catch (e) {
    toast('删除失败：' + (e.message || '未知错误'), 'error')
  } finally {
    saving.value = false
  }
}

function goPublish() {
  if (!current.value) return
  db.focusPaperId = current.value.id
  viewOpen.value = false
  emit('navigate', 'publish')
}

onMounted(async () => {
  await loadCourses()
  await load()
})
</script>

<style scoped>
.paper-icon {
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.paper-icon.blue {
  background: #eef1f7;
  color: #5b6e9e;
}
.paper-icon.pink {
  background: #fff0f6;
  color: #c41d7f;
}
.score-preview {
  display: flex;
  align-items: baseline;
  gap: 4px;
  height: 32px;
  padding: 0 11px;
  border-radius: 6px;
  background: #f5f0e6;
  color: #5b6e9e;
  font-size: 18px;
  font-weight: 600;
}
.score-preview span {
  font-size: 12px;
  font-weight: 400;
  color: #86909c;
}
.mode-hint {
  display: flex;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 6px;
  background: #f5f0e6;
  color: #6b7a95;
  font-size: 12px;
  line-height: 1.7;
}
.mode-hint svg {
  flex: none;
  margin-top: 2px;
  color: #5b6e9e;
}
.paper-meta {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px 16px;
  padding: 15px 16px;
  border-radius: 8px;
  background: #f5f0e6;
  margin-bottom: 18px;
}
.meta-item span {
  display: block;
  margin-bottom: 4px;
  font-size: 11.5px;
  color: #86909c;
}
.meta-item b {
  font-size: 13px;
  color: #1f2329;
}
.question-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.question-head h4 {
  margin: 0;
  font-size: 14px;
  color: #1f2329;
}
.question-head span {
  font-size: 11.5px;
}
.question-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.question-list li {
  padding: 13px 15px;
  border: 1px solid #eef1f7;
  border-radius: 8px;
  background: #fff;
}
.q-top {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 8px;
}
.q-no {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  background: #eef1f7;
  color: #5b6e9e;
  font-size: 11.5px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
}
.q-stem {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.65;
  color: #1f2329;
}
.q-options {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-bottom: 8px;
  font-size: 12.5px;
  color: #6b7688;
}
.q-answer {
  margin: 0;
  padding-top: 8px;
  border-top: 1px dashed #eef1f7;
  font-size: 12px;
  line-height: 1.7;
  color: #6b7280;
}
.pick-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.pick-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px;
  border: 1px solid #eef1f7;
  border-radius: 8px;
}
.pick-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 13px;
  color: #4e5969;
}
.pick-pane-head b {
  color: #1f2329;
}
.pick-pane-head .loading {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.pick-pane-head .spin {
  animation: pick-spin 0.9s linear infinite;
}
.pick-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 10px;
  font-size: 12px;
}
@keyframes pick-spin {
  to { transform: rotate(360deg); }
}
.pick-note {
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #fff7e6;
  color: #ad6800;
  font-size: 11.5px;
  line-height: 1.6;
}
.pick-total {
  color: #5b6e9e;
}
.pick-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 8px;
}
.pick-filters .c-select {
  width: 100%;
  min-width: 0;
}
.pick-search {
  width: 100%;
  margin-bottom: 10px;
}
.pick-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 48vh;
  overflow-y: auto;
  padding-right: 4px;
}
.pick-q {
  padding: 10px 12px;
  border: 1px solid #eef1f7;
  border-radius: 7px;
  background: #fff;
}
.pick-q.picked {
  background: #f7f9ff;
}
.pick-q-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
  font-size: 11.5px;
}
.pick-stem {
  margin: 0 0 8px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #1f2329;
}
.pick-q-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.pick-no {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #eef1f7;
  color: #5b6e9e;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}
.score-field {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #6b7280;
}
.score-field input {
  width: 64px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid #d9d9d9;
  border-radius: 5px;
  font-family: inherit;
  font-size: 12.5px;
  color: #1f2329;
  outline: none;
}
.score-field input:focus {
  border-color: #5b6e9e;
  box-shadow: 0 0 0 2px rgba(91,110,158, 0.12);
}
.pick-ops {
  display: flex;
  gap: 4px;
}
.pick-ops button {
  width: 26px;
  height: 26px;
  border: 1px solid #e5e8ef;
  border-radius: 4px;
  background: #fff;
  color: #4e5969;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.pick-ops button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.pick-ops button.danger {
  color: #d1495b;
}
.pick-ops button:not(:disabled):hover {
  border-color: #5b6e9e;
  color: #5b6e9e;
}
.pick-ops button.danger:not(:disabled):hover {
  border-color: #d1495b;
  color: #d1495b;
}
.pick-foot-hint {
  margin-right: auto;
  font-size: 12px;
  color: #86909c;
}
.c-empty.slim {
  padding: 28px 0;
}
@media (max-width: 900px) {
  .pick-grid {
    grid-template-columns: 1fr;
  }
  .pick-list {
    max-height: 34vh;
  }
}
.confirm-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.75;
  color: #4e5969;
}
@media (max-width: 760px) {
  .paper-meta {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* 行内下拉菜单 */
.c-inline-menu {
  position: relative;
  display: inline-block;
}
.c-inline-menu .caret {
  display: inline-block;
  margin-left: 2px;
  font-size: 10px;
  transform: translateY(-1px);
  opacity: 0.7;
  transition: transform .15s;
}
.c-inline-menu.open .caret {
  transform: translateY(1px) rotate(180deg);
}
.c-menu-pop {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 6px;
  min-width: 130px;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  box-shadow: 0 6px 20px rgba(18, 28, 45, 0.10), 0 2px 6px rgba(18, 28, 45, 0.06);
  padding: 4px;
  z-index: 50;
}
.c-menu-item {
  display: block;
  width: 100%;
  padding: 7px 12px;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 13px;
  color: #3d4a63;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}
.c-menu-item:hover:not(:disabled) {
  background: #f0f4ff;
  color: #3550b0;
}
.c-menu-item:disabled {
  color: #a0a8b8;
  cursor: not-allowed;
}
</style>

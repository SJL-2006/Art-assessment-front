/**
 * 统一 API 封装。
 *
 * 全部业务走 apps/* 下的 DRF 端点（exam、auth、users、org、classroom、questionbank、logs、accounts）。
 *
 * 认证：JWT，access token 存 localStorage['art_access']，请求头带 Authorization: Bearer xxx。
 *      无 token 时请求自动带上，401 时尝试用 refresh token 刷新，刷新失败跳登录页。
 */

// API 基地址：运行时可配置
// 优先级：window.__ART_CONFIG__.API_BASE > import.meta.env.VITE_API_BASE > '/api'（Vite 代理）
function getBaseUrl() {
  if (typeof window !== 'undefined' && window.__ART_CONFIG__?.API_BASE) {
    return window.__ART_CONFIG__.API_BASE.replace(/\/$/, '')
  }
  const envBase = import.meta.env?.VITE_API_BASE
  if (envBase) return envBase.replace(/\/$/, '')
  return '/api'
}
const BASE = getBaseUrl()

/**
 * 解析媒体 URL：完整 URL 原样返回；以 / 开头的相对路径补 MEDIA_BASE 或 origin；其余直接返回。
 *
 * 为什么不用 window.location.origin？
 *   生产环境前端可能跑在 :81（Django 进程，不提供静态文件），
 *   而 /media/ 需要从 :80（Nginx）拉，所以用 MEDIA_BASE 覆盖 origin。
 *
 * 优先级：
 *   window.__ART_CONFIG__.MEDIA_BASE > import.meta.env.VITE_MEDIA_BASE
 *   > 去掉 /api 后缀的 BASE 主机 > window.location.origin
 */
function getMediaBase() {
  if (typeof window !== 'undefined' && window.__ART_CONFIG__?.MEDIA_BASE) {
    return window.__ART_CONFIG__.MEDIA_BASE.replace(/\/$/, '')
  }
  const envMedia = import.meta.env?.VITE_MEDIA_BASE
  if (envMedia) return envMedia.replace(/\/$/, '')
  // 最后兜底：用 BASE 去掉 /api 路径（BASE 已经算好）
  if (BASE && BASE !== '/api') {
    try {
      const u = new URL(BASE, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
      return `${u.protocol}//${u.host}`
    } catch { /* fallthrough */ }
  }
  return typeof window !== 'undefined' ? window.location.origin : ''
}

export function resolveMediaUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('//')) return url
  if (url.startsWith('/')) return getMediaBase() + url
  return url
}

// ---------- Token 管理 ----------
const LS_ACCESS = 'art_access'
const LS_REFRESH = 'art_refresh'

function getToken() {
  return localStorage.getItem(LS_ACCESS) || ''
}
function setToken(access, refresh = '') {
  if (access) localStorage.setItem(LS_ACCESS, access)
  if (refresh) localStorage.setItem(LS_REFRESH, refresh)
}
function clearToken() {
  localStorage.removeItem(LS_ACCESS)
  localStorage.removeItem(LS_REFRESH)
}

// 会话失效时跳回登录页。
// vue-router 的 hash 模式只监听 popstate，直接改 location.hash 触发的是 hashchange，
// 路由不会响应（URL 变了但页面仍停在原视图），所以这里走 router 跳转，失败再整页刷新兜底。
function forceLoginRedirect() {
  const hash = window.location.hash || ''
  if (hash.includes('/login') || hash.includes('/register')) return
  import('./router')
    .then(({ default: router }) => router.replace({ path: '/login', query: { expired: '1' } }))
    .catch(() => {
      window.location.hash = '#/login?expired=1'
      window.location.reload()
    })
}

async function refreshToken() {
  const refresh = localStorage.getItem(LS_REFRESH)
  if (!refresh) return false
  try {
    const res = await fetch(BASE + '/auth/refresh/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    })
    if (!res.ok) return false
    const data = await res.json()
    if (data.access) {
      localStorage.setItem(LS_ACCESS, data.access)
      return true
    }
  } catch { /* noop */ }
  return false
}

// ---------- 通用请求 ----------
// ---------- 自动登录（开发演示用） ----------
// 已移除硬编码 DEFAULT_DEMO_LOGIN：所有 JWT 鉴权接口必须先通过登录页手动登录，
// 登录成功后会把 access/refresh token 写入 localStorage。
// 这样教师端拿到的是教师 token，学生端拿到的是学生 token，不会互相窜。

async function req(url, opts = {}) {
  // FormData（文件上传）时不能设 JSON Content-Type，交给浏览器自动生成 multipart boundary
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
  const headers = { ...(opts.headers || {}) }
  if (!isForm) headers['Content-Type'] = 'application/json'
  // 登录/刷新接口不带 token（即使 localStorage 有残留也跳过，避免旧 token 导致 401）
  const skipAuth = url.includes('/auth/login/') || url.includes('/auth/refresh/')
  const token = skipAuth ? null : getToken()
  if (token) headers['Authorization'] = 'Bearer ' + token

  let res = await fetch(BASE + url, { ...opts, headers })

  // 公共接口（登录/刷新）的 401 永远是业务错误（密码错、凭证格式错），不应走"token 过期"处理链。
  const PUBLIC_PATHS = ['/auth/login/', '/auth/refresh/']
  const isPublicAuth = PUBLIC_PATHS.some(p => url.includes(p))

  // 401 自动刷新重试一次（仅对需要鉴权的接口）
  if (res.status === 401 && !isPublicAuth && localStorage.getItem(LS_REFRESH)) {
    if (await refreshToken()) {
      const retryHeaders = { ...headers, 'Authorization': 'Bearer ' + getToken() }
      res = await fetch(BASE + url, { ...opts, headers: retryHeaders })
    }
  }
  if (res.status === 401 && !isPublicAuth) {
    clearToken()
    // 会话彻底失效：一并清掉本地登录信息并回到登录页。
    // 否则页面会停留在"顶栏还显示已登录、但所有接口 401"的状态，用户无法自行恢复。
    if (!skipAuth) {
      try { localStorage.removeItem('loginInfo') } catch { /* noop */ }
      forceLoginRedirect()
    }
    throw new Error('登录已过期（或未授权）')
  }
  if (!res.ok) {
    let msg = `请求失败: ${res.status}`
    try {
      const e = await res.json()
      msg = e.message || e.detail || msg
      // DRF 字段级校验错误：拼出具体字段原因，避免只显示"参数校验失败"
      const errData = e.data
      if (errData && typeof errData === 'object') {
        const parts = Object.entries(errData)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('，') : v}`)
        if (parts.length) msg += `（${parts.join('；')}）`
      }
    } catch { /* noop */ }
    throw new Error(msg)
  }
  const text = await res.text()
  if (!text) return null
  const data = JSON.parse(text)
  // DRF ApiResponse: { code, message, data }
  if ('code' in data && 'data' in data) {
    // code === 0 → 成功，返回业务数据
    if (data.code === 0) return data.data
    // code === 401 → 走 token 刷新链
    if (data.code === 401 && !isPublicAuth && localStorage.getItem(LS_REFRESH)) {
      if (await refreshToken()) {
        const retryHeaders = { ...headers, 'Authorization': 'Bearer ' + getToken() }
        const retryRes = await fetch(BASE + url, { ...opts, headers: retryHeaders })
        if (retryRes.ok) {
          const retryText = await retryRes.text()
          if (!retryText) return null
          const retryData = JSON.parse(retryText)
          if (retryData.code === 0) return retryData.data
        }
      }
      // 刷新也失败 → 清 token 跳登录
      clearToken()
      try { localStorage.removeItem('loginInfo') } catch { /* noop */ }
      forceLoginRedirect()
      throw new Error(data.message || '登录已过期')
    }
    // 其他非 0 code → 业务错误，抛出 message
    throw new Error(data.message || `操作失败（code=${data.code}）`)
  }
  // 旧 mock 端点直接返回 data（无 code 包装）
  return data
}

async function reqGet(url) { return req(url) }
async function reqPost(url, body) { return req(url, { method: 'POST', body: JSON.stringify(body || {}) }) }
async function reqPut(url, body) { return req(url, { method: 'PUT', body: JSON.stringify(body || {}) }) }
async function reqPatch(url, body) { return req(url, { method: 'PATCH', body: JSON.stringify(body || {}) }) }
async function reqDelete(url) { return req(url, { method: 'DELETE' }) }
// multipart 文件上传：body 直接传 FormData
async function reqUpload(url, formData) { return req(url, { method: 'POST', body: formData }) }

// ---------- API 对象 ----------
export const api = {
  // ===== 认证（apps.users） =====
  auth: {
    login: (username, password) => reqPost('/auth/login/', { username, password }),
    refresh: (refresh) => reqPost('/auth/refresh/', { refresh }),
    me: () => reqGet('/users/me/'),
    // 保存 token 的便捷方法
    setToken,
    getToken,
    clearToken,
  },

  questionbank: {
    // DRF（apps.questionbank） — 路径 /api/questionbank/
    courses: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/questionbank/courses/' + qs)
    },
    chapters: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/questionbank/chapters/' + qs)
    },
    questions: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/questionbank/questions/' + qs)
    },
    // 题库统计：总量 / 状态 / 学科 / 题型 / 最近审核
    stats: () => reqGet('/questionbank/questions/stats/'),

    coursesCreate: (body) => reqPost('/questionbank/courses/', body),
    coursesUpdate: (id, body) => reqPut(`/questionbank/courses/${id}/`, body),
    coursesPatch: (id, body) => reqPatch(`/questionbank/courses/${id}/`, body),
    coursesDelete: (id) => reqDelete(`/questionbank/courses/${id}/`),

    chaptersCreate: (body) => reqPost('/questionbank/chapters/', body),
    chaptersUpdate: (id, body) => reqPut(`/questionbank/chapters/${id}/`, body),
    chaptersPatch: (id, body) => reqPatch(`/questionbank/chapters/${id}/`, body),
    chaptersDelete: (id) => reqDelete(`/questionbank/chapters/${id}/`),

    questionsCreate: (body) => reqPost('/questionbank/questions/', body),
    questionsUpdate: (id, body) => reqPut(`/questionbank/questions/${id}/`, body),
    questionsPatch: (id, body) => reqPatch(`/questionbank/questions/${id}/`, body),
    questionsDelete: (id) => reqDelete(`/questionbank/questions/${id}/`),
    questionReviews: (id) => reqGet(`/questionbank/questions/${id}/reviews/`),
    questionReview: (id, body) => reqPost(`/questionbank/questions/${id}/review/`, body),
    questionUploadResource: (id, formData) => reqUpload(`/questionbank/questions/${id}/resources/`, formData),
    questionDeleteResource: (id, rid) => reqDelete(`/questionbank/questions/${id}/resources/${rid}/`),

    // 试题资源独立管理
    resources: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/questionbank/resources/' + qs)
    },
    resourcesUpdate: (id, body) => reqPatch(`/questionbank/resources/${id}/`, body),
    resourcesDelete: (id) => reqDelete(`/questionbank/resources/${id}/`),

    // 系统操作日志（题库管理端也可见）
    logs: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/logs/' + qs)
    },
  },

  // ===== 新增 apps 业务端点 =====
  exam: {
    // 测评（我可作答的）
    myAssessments: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/my-assessments/' + qs)
    },
    // 测评详情（试卷 + 题目）
    assessmentDetail: (publishId) => reqGet(`/exam/my-assessments/${publishId}/`),
    // 测评记录
    assessmentRecords: () => reqGet('/exam/my-assessments/records/'),
    // 报告
    assessmentReport: (publishId) => reqGet(`/exam/my-assessments/${publishId}/report/`),

    // 答卷
    startSheet: (publishId) => reqPost('/exam/answer-sheets/', { publish_id: publishId }),
    saveAnswers: (sheetId, answers) => reqPut(`/exam/answer-sheets/${sheetId}/answers/`, { answers }),
    submitSheet: (sheetId) => reqPost(`/exam/answer-sheets/${sheetId}/submit/`),

    // ===== 学生端：练习测评（随机组卷，无需发布） =====
    // 随机组卷并开始练习：{ subject, qtypes?, difficulties?, question_count?, grade?, chapter_id? }
    // 兼容旧调用：直接传 'music' / 'art' 时按 { subject } 处理
    practiceRandom: (payload) => reqPost(
      '/exam/practice/random/',
      typeof payload === 'string' ? { subject: payload } : (payload || {}),
    ),
    // 我的练习记录 → { list, total }
    practiceSheets: () => reqGet('/exam/practice/sheets/'),
    // 练习详情（已提交才带 answer/analysis + stats 正确率统计）
    practiceSheetDetail: (sheetId) => reqGet(`/exam/practice/${sheetId}/sheets/`),

    // 成绩曲线：?subject=music|art
    myCurve: (subject) => reqGet('/exam/my-scores/curve/' + (subject ? `?subject=${subject}` : '')),
    // 课外自主学习：上传图片（FormData: image, title?, description?）
    extracurricularUpload: (formData) => reqUpload('/exam/extracurricular/', formData),

    // 证书
    certificates: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/certificates/' + qs)
    },
    certificateDetail: (certId) => reqGet(`/exam/certificates/${certId}/`),
    certificateDownloadUrl: (certId) => BASE + `/exam/certificates/${certId}/download/`,

    // 我的成绩 / 成长
    myScores: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/my-scores/' + qs)
    },
    myGrowth: () => reqGet('/exam/my-growth/'),

    // 学生查看证书（教师端）：GET /api/exam/students/{id}/certificates/
    studentCertificates: (studentId) => reqGet(`/exam/students/${studentId}/certificates/`),
    // 证书下载：后端返回 FileResponse（HTML 附件），需带 JWT，用 fetch + blob
    downloadCertificate: async (certId) => {
      const token = getToken()
      const res = await fetch(BASE + `/exam/certificates/${certId}/download/`, {
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      })
      if (res.status === 401) {
        clearToken()
        try { localStorage.removeItem('loginInfo') } catch { /* noop */ }
        forceLoginRedirect()
        throw new Error('登录已过期（或未授权）')
      }
      if (!res.ok) throw new Error(`下载失败: ${res.status}`)
      return await res.blob()
    },

    // ===== 学生上传证书（需教师审核） =====
    myUploads: () => reqGet('/exam/cert-uploads/'),
    uploadCertificate: (formData) => reqUpload('/exam/cert-uploads/', formData),
    deleteUpload: (id) => reqDelete(`/exam/cert-uploads/${id}/`),
    // 教师审核：GET /api/exam/cert-uploads/review/?status=pending
    reviewUploads: (status) => reqGet('/exam/cert-uploads/review/' + (status ? `?status=${status}` : '')),
    reviewUpload: (id, approved, comment) => reqPost(`/exam/cert-uploads/${id}/review/`, { approved, comment }),

    // ===== 测评数据统计（学校/区县/市州/省级） =====
    // 查询参数：school_id / region_id / grade / subject / ptype
    statsAssessment: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/stats/assessment/' + qs)
    },
    statsAssessmentExportUrl: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return '/exam/stats/assessment/export/' + qs
    },
    // 参与率导出（按学校，区县+）
    statsParticipationExportUrl: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return '/exam/stats/participation/export/' + qs
    },
    // 年级字典（下拉用）
    grades: () => reqGet('/exam/grades/'),

    // ===== 补录（学校/区县/市州） =====
    backfills: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/backfills/' + qs)
    },
    backfillDetail: (id) => reqGet(`/exam/backfills/${id}/`),
    backfillCreate: (body) => reqPost('/exam/backfills/', body),
    backfillApprove: (id, comment) => reqPost(`/exam/backfills/${id}/approve/`, comment ? { comment } : {}),
    backfillReject: (id, comment) => reqPost(`/exam/backfills/${id}/reject/`, comment ? { comment } : {}),
    backfillScore: (id, score, comment) => reqPatch(`/exam/backfills/${id}/score/`, { score, comment }),
    backfillVerify: (id, comment) => reqPost(`/exam/backfills/${id}/verify/`, comment ? { comment } : {}),
    backfillWithdraw: (id) => reqPost(`/exam/backfills/${id}/withdraw/`, {}),
    backfillDirect: (body) => reqPost('/exam/backfills/direct/', body),
    backfillOptions: () => reqGet('/exam/backfills/options/'),
    backfillStats: () => reqGet('/exam/backfills/stats/'),
    backfillExportUrl: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return '/exam/backfills/export/' + qs
    },
    // 成绩补录（items: [{ student_id | student_no, score, course_id?, klass_id?, comment? }]）
    scoresSupplement: (items) => reqPost('/exam/scores/supplement/', { items }),

    // ===== 教师端：试卷与发布 =====
    papers: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/papers/' + qs)
    },
    paperDetail: (paperId) => reqGet(`/exam/papers/${paperId}/`),
    papersCreate: (body) => reqPost('/exam/papers/', body),
    papersUpdate: (paperId, body) => reqPut(`/exam/papers/${paperId}/`, body),
    papersDelete: (paperId) => reqDelete(`/exam/papers/${paperId}/`),
    // 暂存试卷：按顺序重建试题关联，每题分值由老师填写 { questions: [{ question_id, score }] }
    paperDraft: (paperId, questions) => reqPost(`/exam/papers/${paperId}/draft/`, { questions }),
    papersAutoGenerate: (body) => reqPost('/exam/papers/auto-generate/', body),

    publishes: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/publishes/' + qs)
    },
    publishCreate: (body) => reqPost('/exam/publishes/', body),
    publishRecall: (publishId) => reqPost(`/exam/publishes/${publishId}/recall/`),
    // 重新发布：后端若有对称 publish action 可走 publish，否则复用 recall 端点
    // （部分后端 recall 会根据当前状态做双向切换：published→recalled，recalled→published）
    publishRepublish: (publishId) => reqPost(`/exam/publishes/${publishId}/publish/`),

    // ===== 趣味课堂内容（教师发布 / 学生浏览） =====
    funContents: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/exam/fun-contents/' + qs)
    },
    funContentDetail: (id) => reqGet(`/exam/fun-contents/${id}/`),
    funContentCreate: (body) => reqPost('/exam/fun-contents/', body),
    funContentUpdate: (id, body) => reqPut(`/exam/fun-contents/${id}/`, body),
    funContentDelete: (id) => reqDelete(`/exam/fun-contents/${id}/`),
    funContentPublish: (id) => reqPost(`/exam/fun-contents/${id}/publish/`),
    funContentRecall: (id) => reqPost(`/exam/fun-contents/${id}/recall/`),

    // ===== 教师端：评分与成绩 =====
    // 查看学生课外学习材料
    studentExtracurricular: (studentId) => reqGet(`/exam/students/${studentId}/extracurricular/`),
    // 查看学生测评成绩（含平时表现、学科均分）
    studentScores: (studentId) => reqGet(`/exam/students/${studentId}/scores/`),
    // 为学生平时表现评分 { score, comment?, course_id?, klass_id? }
    dailyScore: (studentId, body) => reqPost(`/exam/students/${studentId}/scores/daily/`, body),
    // 导入学生线下成绩（xlsx，FormData 字段名 file）
    importScores: (formData) => reqUpload('/exam/scores/import/', formData),

    // ===== 带鉴权文件下载（blob → a[download]） =====
    // 试卷音频图片材料 zip / 试卷答案 txt / 成绩导入模板 / 学生成绩导出 / 学生证书导出
    paperMaterialsUrl: (paperId) => `/exam/papers/${paperId}/materials/`,
    paperAnswersUrl: (paperId) => `/exam/papers/${paperId}/answers/`,
    scoreTemplateUrl: () => '/exam/scores/template/',
    studentScoresExportUrl: (studentId) => `/exam/students/${studentId}/scores/export/`,
    studentCertsExportUrl: (studentId) => `/exam/students/${studentId}/certificates/export/`,
    downloadFile: async (url, filename) => {
      const token = getToken()
      const res = await fetch(BASE + url, {
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      })
      if (res.status === 401) {
        clearToken()
        try { localStorage.removeItem('loginInfo') } catch { /* noop */ }
        forceLoginRedirect()
        throw new Error('登录已过期（或未授权）')
      }
      if (!res.ok) throw new Error(`下载失败: ${res.status}`)
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = filename
      a.click()
      URL.revokeObjectURL(a.href)
    },
  },

  // ===== 个人信息（apps.users） =====
  profile: {
    me: () => reqGet('/users/me/'),
    updateMe: (body) => reqPut('/users/me/', body),
    changePassword: (oldPassword, newPassword) =>
      reqPost('/users/change-password/', { old_password: oldPassword, new_password: newPassword }),
    // 头像上传：FormData 字段 avatar，返回 { avatar: <url> }
    uploadAvatar: (formData) => reqUpload('/users/me/avatar/', formData),
  },

  classroom: {
    // 后端 apps.classroom 的 ClassRoomViewSet.list = /api/classroom/classes/
    myClasses: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/classroom/classes/' + qs)
    },
    classDetail: (classId) => reqGet(`/classroom/classes/${classId}/`),
    // 学生查自己已通过审核的班级：GET /api/classroom/classes/my/
    myClass: () => reqGet('/classroom/classes/my/'),
    // 班级搜索（限本校）：GET /api/classroom/classes/search/?q=
    searchClasses: (q) => reqGet('/classroom/classes/search/?q=' + encodeURIComponent(q)),
    // 后端 ClassStudentViewSet.list = /api/classroom/class-students/?class={id}（可加 &status=pending）
    classStudents: (classId, status) => {
      const s = status ? `&status=${status}` : ''
      return reqGet(`/classroom/class-students/?class=${classId}${s}`)
    },
    // 班级教师列表：GET /api/classroom/class-teachers/?class={id}（可加 &status=pending）
    classTeachers: (classId, status) => {
      const s = status ? `&status=${status}` : ''
      return reqGet(`/classroom/class-teachers/?class=${classId}${s}`)
    },
    // 创建班级：POST /api/classroom/classes/（教师创建时后端自动把自己设为班主任）
    createClass: (body) => reqPost('/classroom/classes/', body),
    // 修改班级：PATCH /api/classroom/classes/{id}/（局部更新，避免漏传 school 等必填字段）
    updateClass: (classId, body) => reqPatch(`/classroom/classes/${classId}/`, body),
    // 解散班级：DELETE /api/classroom/classes/{id}/（软删除）
    deleteClass: (classId) => reqDelete(`/classroom/classes/${classId}/`),
    joinClass: (classId) => reqPost(`/classroom/classes/${classId}/join/`),
    quitClass: (classId) => reqPost(`/classroom/classes/${classId}/quit/`),
    // 换班：body { target_class_id, reason? }
    changeClass: (classId, body) => reqPost(`/classroom/classes/${classId}/change/`, body),
    // 教师申请担任科任教师
    joinTeacher: (classId, body) => reqPost(`/classroom/classes/${classId}/join-teacher/`, body || {}),
    // 审核：body { approved: true/false }
    approveStudent: (classId, studentId, approved) =>
      reqPost(`/classroom/classes/${classId}/students/${studentId}/approve/`, { approved }),
    // 把学生移出班级（仅班主任）：POST /api/classroom/classes/{id}/students/{sid}/remove/
    removeStudent: (classId, studentId) =>
      reqPost(`/classroom/classes/${classId}/students/${studentId}/remove/`, {}),
    approveTeacher: (classId, teacherId, approved) =>
      reqPost(`/classroom/classes/${classId}/teachers/${teacherId}/approve/`, { approved }),
    // 批量导入学生入班：body { student_ids? / student_nos? }
    inviteStudents: (classId, body) => reqPost(`/classroom/classes/${classId}/students/import/`, body),
    // ===== 班级课程（科任教师发布题库课程给所教班级）=====
    // 某班级已发布的课程：GET /api/classroom/classes/{id}/courses/
    classCourses: (classId) => reqGet(`/classroom/classes/${classId}/courses/`),
    // 发布课程到班级：POST /api/classroom/classes/{id}/courses/  body { course }
    publishCourse: (classId, body) => reqPost(`/classroom/classes/${classId}/courses/`, body),
    // 取消发布：DELETE /api/classroom/classes/{id}/courses/{courseId}/
    unpublishCourse: (classId, courseId) => reqDelete(`/classroom/classes/${classId}/courses/${courseId}/`),
    // 学生端：查看自己所在班级已发布的课程
    myClassCourses: () => reqGet('/classroom/classes/my/courses/'),
  },

  // ===== 账号管理（apps.users AccountViewSet） =====
  accounts: {
    // 账号列表：?role=student&keyword=（匹配账号/学籍/姓名，教师限本校学生）
    list: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/accounts/' + qs)
    },
    detail: (id) => reqGet(`/accounts/${id}/`),
    // 创建账号：POST /api/accounts/
    create: (body) => reqPost('/accounts/', body),
    // 修改账号：PATCH /api/accounts/{id}/
    update: (id, body) => reqPatch(`/accounts/${id}/`, body),
    // 删除账号：DELETE /api/accounts/{id}/（软删除，is_active=false）
    delete: (id) => reqDelete(`/accounts/${id}/`),
    // 重置密码：POST /api/accounts/{id}/reset-password/ { new_password }
    resetPassword: (id, newPassword) => reqPost(`/accounts/${id}/reset-password/`, { new_password: newPassword }),
    // 学生身份材料：GET /api/accounts/{id}/materials/
    materials: (id) => reqGet(`/accounts/${id}/materials/`),
    // 批量创建：POST /api/accounts/batch-create/
    batchCreate: (body) => reqPost('/accounts/batch-create/', body),
    batchImport: (body) => reqPost('/accounts/batch-import/', body),
  },

  org: {
    // 后端 apps.org 的 SchoolViewSet.list = /api/org/schools/
    schools: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/org/schools/' + qs)
    },
    schoolDetail: (schoolId) => reqGet(`/org/schools/${schoolId}/`),
    schoolCreate: (body) => reqPost('/org/schools/', body),
    schoolUpdate: (schoolId, body) => reqPut(`/org/schools/${schoolId}/`, body),
    schoolPatch: (schoolId, body) => reqPatch(`/org/schools/${schoolId}/`, body),
    schoolDelete: (schoolId) => reqDelete(`/org/schools/${schoolId}/`),
    regions: (params) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : ''
      return reqGet('/org/regions/' + qs)
    },
    regionDetail: (id) => reqGet(`/org/regions/${id}/`),
    createRegion: (body) => reqPost('/org/regions/', body),
    regionUpdate: (id, body) => reqPut(`/org/regions/${id}/`, body),
    regionDelete: (id) => reqDelete(`/org/regions/${id}/`),
  },
}

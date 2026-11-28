export function formatStudentNo(no) {
  if (!no) return '—'
  const s = String(no).trim()
  if (!s) return '—'
  // 简单格式化：每 4 位加一个空格
  return s.replace(/(.{4})/g, '$1 ').trim()
}

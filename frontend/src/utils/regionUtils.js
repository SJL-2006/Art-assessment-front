// 地区层级辅助函数

/**
 * 把后端 regions 列表规整成可按 level 过滤的结构
 * level: province / city / district
 */
export function normalizeRegions(list = []) {
  return list.map(r => ({
    ...r,
    id: r.id ?? r.pk,
    name: r.name || r.label || '',
    level: r.level || inferLevel(r),
    parent_id: r.parent_id ?? r.parentId ?? null
  }))
}

function inferLevel(r) {
  const n = String(r.name || '')
  if (n.includes('省')) return 'province'
  if (n.includes('市') || n.includes('州')) return 'city'
  if (n.includes('区') || n.includes('县')) return 'district'
  return r.parent_id ? 'district' : 'city'
}

/**
 * 从 regions 列表里按 level 过滤
 * @param {Array} regions - normalizeRegions 处理后的数组
 * @param {string} level - province / city / district
 */
export function filterByLevel(regions, level) {
  if (!Array.isArray(regions)) return []
  return regions.filter(r => r.level === level)
}

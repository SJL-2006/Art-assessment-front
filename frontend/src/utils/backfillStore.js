// 补录状态元信息

export const STATUS_META_MAP = {
  pending:   { label: '待核实', tone: 'amber' },
  verified:  { label: '待入账', tone: 'blue' },
  approved:  { label: '已入账', tone: 'green' },
  rejected:  { label: '已驳回', tone: 'red' },
  withdrawn: { label: '已撤回', tone: 'gray' }
}

export function statusMeta(status) {
  return STATUS_META_MAP[status] || { label: status || '未知', tone: 'gray' }
}

// 以下为 BackfillFlow / BackfillDetail 未用到但 ConsoleView 引用的 stub
export function readLedger() { return [] }
export function scopeRecords(list) { return list }
export function onLedgerChange() {}

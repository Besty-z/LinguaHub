export const PLAN_NO_STORAGE_KEY = 'linguahub:plans'

export function genPlanNo(seq: number, date: Date = new Date()): string {
  const year = date.getFullYear()
  const padded = String(seq).padStart(4, '0')
  return `PLN-${year}-${padded}`
}

export function nextPlanNo(existing: Array<{ planNo: string }>, date: Date = new Date()): string {
  const year = date.getFullYear()
  const prefix = `PLN-${year}-`
  let maxSeq = 0
  for (const p of existing) {
    if (!p.planNo.startsWith(prefix)) continue
    const num = parseInt(p.planNo.slice(prefix.length), 10)
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num
  }
  return genPlanNo(maxSeq + 1, date)
}

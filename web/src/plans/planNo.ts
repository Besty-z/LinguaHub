export const PLAN_NO_STORAGE_KEY = 'linguahub:plans'

/** Fixture plans must be scoped to the signed-in account, even on one browser. */
export function planStorageKey(): string {
  let account = 'anonymous'
  try {
    const raw = localStorage.getItem('linguahub:session')
    if (raw) {
      const session = JSON.parse(raw) as { learnerNo?: string; account?: string }
      account = session.learnerNo || session.account || 'anonymous'
    }
  } catch {
    // Treat malformed session data as signed out.
  }
  return `${PLAN_NO_STORAGE_KEY}:${encodeURIComponent(account.trim().toLowerCase())}`
}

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

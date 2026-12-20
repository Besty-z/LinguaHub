export type HistoryItem = {
  at: string
  title: string
  detail?: string
}

const storageKey = (skill: string) => `linguahub:history:${skill}`

export function addHistory(skill: string, item: Omit<HistoryItem, 'at'>) {
  try {
    const raw = localStorage.getItem(storageKey(skill))
    const list: HistoryItem[] = raw ? JSON.parse(raw) : []
    list.unshift({ ...item, at: new Date().toISOString() })
    localStorage.setItem(storageKey(skill), JSON.stringify(list.slice(0, 30)))
  } catch {
    // 本地历史仅作辅助，存储失败不影响练习
  }
}

export function readHistory(skill: string): HistoryItem[] {
  try {
    const raw = localStorage.getItem(storageKey(skill))
    return raw ? (JSON.parse(raw) as HistoryItem[]) : []
  } catch {
    return []
  }
}

export function formatHistoryTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

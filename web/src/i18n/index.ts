import { zh, type ZhKey } from './zh'

function get(obj: unknown, path: string): string {
  const parts = path.split('.')
  let cur: unknown = obj
  for (const p of parts) {
    if (cur == null) return path
    cur = (cur as Record<string, unknown>)[p]
  }
  return typeof cur === 'string' ? cur : path
}

export function t(key: ZhKey): string {
  return get(zh, key)
}

export { zh, type ZhKey }

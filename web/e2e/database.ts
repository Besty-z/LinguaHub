import { readFileSync } from 'node:fs'
import path from 'node:path'

export function getE2EDatabaseUrl(): string {
  let source = process.env.E2E_DATABASE_URL
  if (!source) {
    source = process.env.TEST_DATABASE_URL
    if (!source) {
      try {
        const rootEnv = readFileSync(path.resolve(process.cwd(), '../.env'), 'utf8')
        const line = rootEnv.split(/\r?\n/).find((item) => item.trimStart().startsWith('TEST_DATABASE_URL='))
        source = line?.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '')
      } catch {
        source = undefined
      }
    }
  }
  const target = new URL(source || 'postgresql+psycopg://englishlearn:englishlearn@127.0.0.1:55433/englishlearn_test')
  if (process.env.E2E_DATABASE_URL && target.pathname !== '/lingualab_el_e2e') {
    throw new Error('E2E_DATABASE_URL 必须指向专用数据库 lingualab_el_e2e')
  }
  target.pathname = '/lingualab_el_e2e'
  return target.toString()
}

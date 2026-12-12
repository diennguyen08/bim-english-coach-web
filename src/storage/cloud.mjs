import { backup, checkBackup } from '../domain/state.mjs'
import { recentResults } from '../domain/workplace.mjs'
import { canonical, emptyState } from './database.mjs'

export class CloudError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export async function request(path, method = 'GET', data, headers = {}) {
  let response
  try {
    response = await fetch('./api/' + path, {
      method, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: data ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: data ? JSON.stringify(data) : undefined,
    })
  } catch {
    throw new CloudError(0, 'Mất kết nối. Kiểm tra mạng rồi thử lại. / Check your connection and retry.')
  }
  const messages = {
    401: path === 'login' ? 'Mật khẩu chưa đúng. / Incorrect password.' : 'Phiên đã hết hạn. Vui lòng đăng nhập lại. / Sign in again.',
    409: 'Dữ liệu đã thay đổi ở máy khác. Giữ lại báo cáo và tải lại trang trước khi lưu. / Data changed. Keep your report and reload.',
    413: 'Dữ liệu vượt giới hạn đồng bộ 1,8 MB. / Sync data exceeds 1.8 MB.',
    429: 'Thử đăng nhập lại sau 10 phút. / Try signing in again in 10 minutes.',
  }
  if (!response.ok) throw new CloudError(response.status, messages[response.status] ?? 'Không thể đồng bộ. Thử lại. / Sync failed. Please retry.')
  return response.json()
}

function reportKey(state) {
  const latest = recentResults(state.sessions)[0]
  return latest && canonical([latest.id, latest.updatedAt, latest.report])
}

// Keep the signed-in account in memory. Only expose a changed snapshot after D1 acknowledges it.
export class CloudStore {
  revision = -1
  plan = null
  pending = Promise.resolve()

  run(operation) {
    const result = this.pending.then(operation)
    this.pending = result.catch(() => {})
    return result
  }

  read() {
    return this.run(async () => {
      const { revision, backup: envelope, plan } = await request('state')
      const state = envelope ? checkBackup(envelope).stores : emptyState()
      this.revision = revision
      this.state = state
      this.plan = plan
      return state
    })
  }

  write(update) {
    return this.run(async () => {
      const next = structuredClone(this.state)
      const result = update(next)
      const payload = { revision: this.revision, backup: checkBackup(backup(next)) }
      const saved = await request('state', 'PUT', payload)
      if (reportKey(next) !== reportKey(this.state)) this.plan = null
      this.revision = saved.revision
      this.state = next
      return result
    })
  }
}

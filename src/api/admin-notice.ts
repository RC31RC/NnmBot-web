import request, { ADMIN_API_PREFIX } from '@/utils/http'

export interface AdminNotice {
  id: string
  title: string
  content: string
  taskId?: string
  taskType?: string
  taskStatus?: 'COMPLETED' | 'FAILED' | 'CANCELLED'
  previewId?: string
  previewDataset?: string
  createdAt: string
  expiresAt: string
}

export function fetchAdminNotices() {
  return request.post<AdminNotice[]>({ url: `${ADMIN_API_PREFIX}/notices/list`, data: {} })
}

export function fetchAdminNoticeHistory(current = 1, size = 20) {
  return request.post<{ records: AdminNotice[]; current: number; size: number; total: number }>({
    url: `${ADMIN_API_PREFIX}/notices/history`,
    data: { current, size }
  })
}

export function publishAdminNotice(title: string, content: string, expiresAt: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/notices/publish`,
    data: { title, content, expiresAt }
  })
}

export function dismissAdminNotice(id: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/notices/${encodeURIComponent(id)}/dismiss`,
    data: {}
  })
}

export function dismissAllAdminNotices() {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/notices/dismiss-all`, data: {} })
}

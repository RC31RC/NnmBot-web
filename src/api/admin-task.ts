import request, { ADMIN_API_PREFIX } from '@/utils/http'
import { mittBus } from '@/utils/sys'
import { consumeSseStream, sseUrl } from '@/utils/http/sse'
import { HttpError } from '@/utils/http/error'

export type AdminTaskStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

export interface AdminTaskEvent<T = unknown> {
  taskId: string
  taskType: string
  status: AdminTaskStatus
  stage: string
  message: string
  current: number
  total: number
  percent: number
  result?: T
  error?: string
  errorCode?: number
  errorType?: 'BUSINESS' | 'SYSTEM'
  sequence: number
  updatedAt: string
}

export interface AdminTaskSubmission {
  taskId: string
  taskType: string
}

function requireTaskId(taskId: string) {
  const normalized = taskId?.trim()
  if (!normalized) {
    throw new Error('管理端任务 ID 不能为空')
  }
  return normalized
}

export class AdminTaskError extends Error {
  readonly taskId: string
  readonly errorCode?: number
  readonly errorType?: 'BUSINESS' | 'SYSTEM'

  constructor(event: AdminTaskEvent) {
    super(event.error || event.message || '管理端任务执行失败')
    this.name = 'AdminTaskError'
    this.taskId = event.taskId
    this.errorCode = event.errorCode
    this.errorType = event.errorType
  }
}

export function fetchAdminTask<T = unknown>(
  taskId: string,
  options: { showErrorMessage?: boolean; signal?: AbortSignal } = {}
) {
  const normalizedTaskId = requireTaskId(taskId)
  return request.post<AdminTaskEvent<T>>({
    url: `${ADMIN_API_PREFIX}/tasks/${encodeURIComponent(normalizedTaskId)}`,
    data: {},
    ...options
  })
}

export function cancelAdminTask(taskId: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/tasks/${encodeURIComponent(requireTaskId(taskId))}/cancel`,
    data: {}
  })
}

function taskEventsUrl(taskId: string) {
  const normalizedTaskId = requireTaskId(taskId)
  return sseUrl(`${ADMIN_API_PREFIX}/tasks/${encodeURIComponent(normalizedTaskId)}/events`)
}

async function consumeTaskStream(
  taskId: string,
  signal: AbortSignal,
  onEvent: (event: AdminTaskEvent) => boolean
) {
  await consumeSseStream<AdminTaskEvent>(taskEventsUrl(taskId), {
    signal,
    onEvent: ({ data }) => onEvent(data)
  })
}

interface TaskWatch {
  latest?: AdminTaskEvent
  listeners: Set<(event: AdminTaskEvent) => void>
  completion: Promise<AdminTaskEvent>
}

const taskWatches = new Map<string, TaskWatch>()

function observeAdminTask(taskId: string, onEvent: (event: AdminTaskEvent) => void) {
  return new Promise<AdminTaskEvent>((resolve, reject) => {
    const controller = new AbortController()
    let finished = false
    let latest: AdminTaskEvent | undefined
    let pollFailures = 0
    let pollTimer: ReturnType<typeof setTimeout> | undefined
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined

    const finish = (error?: unknown) => {
      if (finished) return
      finished = true
      clearTimeout(pollTimer)
      clearTimeout(reconnectTimer)
      controller.abort()
      if (error) reject(error)
      else resolve(latest!)
    }
    const publish = (event: AdminTaskEvent) => {
      if (finished || (latest && event.sequence <= latest.sequence)) return
      pollFailures = 0
      latest = event
      onEvent(event)
      if (event.status === 'FAILED' || event.status === 'CANCELLED')
        finish(new AdminTaskError(event))
      else if (event.status === 'COMPLETED') finish()
    }
    const connect = async () => {
      try {
        await consumeTaskStream(taskId, controller.signal, (event) => {
          publish(event)
          return finished
        })
      } catch {
        // SSE 断开不代表业务失败，状态查询继续确认任务结果。
      } finally {
        if (!finished) reconnectTimer = setTimeout(() => void connect(), 800)
      }
    }
    const poll = async () => {
      try {
        const event = await fetchAdminTask(taskId, {
          showErrorMessage: false,
          signal: controller.signal
        })
        pollFailures = 0
        publish(event)
      } catch (error) {
        const unavailable = error instanceof HttpError && [401, 403, 404].includes(error.code)
        // 临时网络故障允许重试；权限、过期或持续不可达时释放订阅。
        if (unavailable || ++pollFailures >= 3) finish(error)
      } finally {
        if (!finished) pollTimer = setTimeout(() => void poll(), 60000)
      }
    }

    // 独立查询兜底，避免 SSE 长连接未结束时永远无法获知终态。
    void connect()
    void poll()
  })
}

export async function waitAdminTask<T = unknown>(
  taskId: string,
  onEvent: (event: AdminTaskEvent<T>) => void
) {
  const normalizedTaskId = requireTaskId(taskId)
  let watch = taskWatches.get(normalizedTaskId)
  if (!watch) {
    const created: TaskWatch = {
      listeners: new Set(),
      completion: observeAdminTask(normalizedTaskId, (event) => {
        created.latest = event
        try {
          mittBus.emit('adminTaskEvent', event)
        } catch (error) {
          console.error('管理端任务通知处理失败', error)
        }
        created.listeners.forEach((listener) => {
          try {
            listener(event)
          } catch (error) {
            console.error('管理端任务进度处理失败', error)
          }
        })
      }).finally(() => taskWatches.delete(normalizedTaskId))
    }
    watch = created
    taskWatches.set(normalizedTaskId, watch)
  }
  const listener = (event: AdminTaskEvent) => onEvent(event as AdminTaskEvent<T>)
  watch.listeners.add(listener)
  try {
    if (watch.latest) listener(watch.latest)
    return (await watch.completion) as AdminTaskEvent<T>
  } finally {
    watch.listeners.delete(listener)
  }
}

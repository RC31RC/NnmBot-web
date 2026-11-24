import { useUserStore } from '@/store/modules/user'
import { API_BASE_PATH, refreshAccessToken } from './index'

export interface SseEvent<T> {
  event: string
  data: T
  id?: string
}

export interface ConsumeSseOptions<T> {
  signal?: AbortSignal
  /** 返回 true 时停止消费并关闭连接，未返回值时持续订阅。 */
  onEvent: (event: SseEvent<T>) => boolean | void
}

export function sseUrl(path: string) {
  return `${API_BASE_PATH}${path}`
}

/**
 * 通过 fetch 读取带 Bearer 鉴权的 SSE。
 * 原生 EventSource 无法设置 Authorization 请求头，因此管理端长连接统一走这里。
 */
export async function consumeSseStream<T>(
  url: string,
  { signal, onEvent }: ConsumeSseOptions<T>,
  allowRefresh = true
): Promise<void> {
  const response = await openSse(url, signal)
  if (response.status === 401 && allowRefresh && (await refreshAccessToken())) {
    return consumeSseStream(url, { signal, onEvent }, false)
  }
  if (!response.ok || !response.body) {
    throw new Error(`SSE 连接失败（${response.status}）`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() || ''
      for (const block of blocks) {
        if (dispatchSseBlock(block, onEvent)) return
      }
    }
    buffer += decoder.decode()
    if (buffer.trim()) dispatchSseBlock(buffer, onEvent)
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}

async function openSse(url: string, signal?: AbortSignal) {
  const { accessToken } = useUserStore()
  return fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'text/event-stream',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    cache: 'no-store',
    signal
  })
}

function dispatchSseBlock<T>(block: string, onEvent: ConsumeSseOptions<T>['onEvent']): boolean {
  let event = 'message'
  let id: string | undefined
  const dataLines: string[] = []

  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('id:')) {
      id = line.slice(3).trim()
    } else if (line.startsWith('data:')) {
      const value = line.slice(5)
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value)
    }
  }

  if (dataLines.length === 0 || event === 'keepalive') return false
  return (
    onEvent({
      event,
      id,
      data: JSON.parse(dataLines.join('\n')) as T
    }) === true
  )
}

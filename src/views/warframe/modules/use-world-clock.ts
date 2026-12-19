import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import {
  computed,
  onActivated,
  onDeactivated,
  provide,
  ref,
  watch,
  type InjectionKey,
  type Ref
} from 'vue'

const SECOND_MS = 1000
const EPOCH_MS_THRESHOLD = 100_000_000_000
const ABSOLUTE_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/
const worldDateTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})

export const worldClockKey: InjectionKey<Readonly<Ref<number>>> = Symbol('warframe-world-clock')

/** 以服务端时间校时，仅由当前可见页面的倒计时订阅每秒变化。 */
export function useWorldClock(isSectionActive: () => boolean) {
  const routeActive = ref(true)
  const visibility = useDocumentVisibility()
  const active = computed(
    () => routeActive.value && isSectionActive() && visibility.value === 'visible'
  )
  onActivated(() => (routeActive.value = true))
  onDeactivated(() => (routeActive.value = false))
  const nowMs = ref(Date.now())
  let serverEpoch = nowMs.value
  let receivedAt = performance.now()
  const tick = () => {
    nowMs.value = serverEpoch + performance.now() - receivedAt
  }
  const { pause, resume } = useIntervalFn(tick, SECOND_MS, { immediate: false })
  watch(
    active,
    (isActive) => {
      if (isActive) {
        tick()
        resume()
      } else pause()
    },
    { immediate: true }
  )
  provide(worldClockKey, nowMs)
  const sync = (servedAt?: string) => {
    const parsed = servedAt ? Date.parse(servedAt) : NaN
    serverEpoch = Number.isFinite(parsed) ? parsed : Date.now()
    receivedAt = performance.now()
    tick()
  }
  return { active, nowMs, sync }
}

/** 仅接受带时区的绝对时刻，避免把摘要里的 MM-dd HH:mm 误认为截止时间。 */
export function worldExpiry(row: Record<string, unknown>): string | undefined {
  const value = row.expiryInstant || row.expiry || row.expiresAt || row.end
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    // Jackson Instant 可按秒或毫秒序列化；两种格式统一转为绝对时间。
    const millis = value < EPOCH_MS_THRESHOLD ? value * SECOND_MS : value
    const date = new Date(millis)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
  }
  return typeof value === 'string' && ABSOLUTE_TIMESTAMP.test(value) ? value : undefined
}

/** 绝对时刻统一显示为北京时间；已经格式化的摘要和普通文本原样返回。 */
export function formatWorldTimestamp(value?: string): string {
  if (!value) return '-'
  if (!ABSOLUTE_TIMESTAMP.test(value)) return value
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return value
  const { month, day, hour, minute } = Object.fromEntries(
    worldDateTime.formatToParts(timestamp).map((part) => [part.type, part.value])
  )
  return `${month}-${day} ${hour}:${minute}`
}

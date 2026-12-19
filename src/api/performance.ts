import request, { ADMIN_API_PREFIX } from '@/utils/http'

export interface PerformanceSnapshot {
  sampledAt: string
  uptimeMs: number
  instance: string
  paused?: boolean
  reasons: string[]
  resources: Record<string, number>
  events: Record<string, number>
  stages: Array<{
    stage: string
    count: number
    mean: number
    p50: number | null
    p95: number | null
    p99: number | null
  }>
  pools: Array<{ name: string; active: number; workers: number; queued: number; capacity: number }>
  hosts: Array<{ host: string; count: number; failed: number; throttled: number; mean: number }>
}

export interface PerformanceCluster {
  sampledAt: string
  respondingInstance: string
  shared: boolean
  instances: PerformanceSnapshot[]
}

export function fetchPerformance() {
  return request.post<PerformanceCluster>({
    url: `${ADMIN_API_PREFIX}/performance/query`,
    data: {},
    showErrorMessage: false
  })
}

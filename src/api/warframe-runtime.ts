import request, { ADMIN_API_PREFIX } from '@/utils/http'

export interface RuntimePage<T> {
  records: T[]
  current: number
  size: number
  total: number
}
export interface RuntimeDataQuery {
  keyword?: string
  current: number
  size: number
}
export interface ArbitrationQuery extends RuntimeDataQuery {
  from?: string
  until?: string
}
export interface RivenWeeklyQuery extends RuntimeDataQuery {
  platform: string
}
export interface RuntimeSnapshotVO {
  available: boolean
  stale: boolean
  source?: string
  fetchedAt?: string
  notice?: string
  entries: RuntimePage<Record<string, unknown>>
}
export interface ArbitrationManagementVO extends RuntimeSnapshotVO {
  rangeFrom?: string
  rangeUntil?: string
}
export type KuvaMissionManagementVO = RuntimeSnapshotVO
export type SteelIncursionManagementVO = ArbitrationManagementVO
export interface RivenWeeklyManagementVO extends RuntimeSnapshotVO {
  platform: string
}
const base = `${ADMIN_API_PREFIX}/warframe/runtime`
export const queryArbitration = (data: ArbitrationQuery) =>
  request.post<ArbitrationManagementVO>({ url: `${base}/arbitration/query`, data })
export const queryRivenWeekly = (data: RivenWeeklyQuery) =>
  request.post<RivenWeeklyManagementVO>({ url: `${base}/riven-weekly/query`, data })
export const queryKuvaMissions = (data: RuntimeDataQuery) =>
  request.post<KuvaMissionManagementVO>({ url: `${base}/kuva-missions/query`, data })
export const querySteelIncursions = (data: ArbitrationQuery) =>
  request.post<SteelIncursionManagementVO>({ url: `${base}/steel-incursions/query`, data })
export const queryWorldStateFields = () =>
  request.post<Api.Warframe.WorldStateFieldInspectionVO>({
    url: `${ADMIN_API_PREFIX}/warframe/world-state/fields/query`,
    data: {}
  })

export interface DescendiaRewardSelection {
  week: string
  floor: number
  difficulty: 'normal' | 'steelPath'
  optionKey: string | null
}
export const confirmDescendiaReward = (data: DescendiaRewardSelection) =>
  request.post<void>({ url: `${ADMIN_API_PREFIX}/warframe/world-state/descendia/reward`, data })

export interface VendorWeapon {
  key: string
  name: string
  imageUrl?: string
  price?: string
  element?: string
  bonusPercent?: number
}

export interface WeaponVendorRotation {
  elements: { code: string; label: string }[]
  vendors: {
    code: string
    label: string
    round: string
    expiry: string
    batch?: string
    weapons: VendorWeapon[]
  }[]
}

export interface VendorObservation {
  vendor: string
  round: string
  weaponKey: string
  element: string | null
  bonusPercent: number | null
}

export const queryWeaponVendors = () =>
  request.post<WeaponVendorRotation>({ url: `${base}/weapon-vendors/query`, data: {} })
export const observeVendorWeapon = (data: VendorObservation) =>
  request.post<WeaponVendorRotation>({ url: `${base}/weapon-vendors/observation`, data })

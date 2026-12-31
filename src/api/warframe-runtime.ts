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
interface ScheduleManagementVO extends RuntimeSnapshotVO {
  rangeFrom?: string
  rangeUntil?: string
}
export interface ArbitrationManagementVO extends ScheduleManagementVO {
  rating?: {
    from: string
    through: string
    publishedAt: string
    samples: number
    sampledNodes: number
    ratedNodes: number
    stale: boolean
  } | null
}
export type KuvaMissionManagementVO = RuntimeSnapshotVO
export type SteelIncursionManagementVO = ScheduleManagementVO
export interface RivenWeeklyManagementVO extends RuntimeSnapshotVO {
  platform: string
}
const base = `${ADMIN_API_PREFIX}/warframe/runtime`
export const queryArbitration = (data: ArbitrationQuery, signal?: AbortSignal) =>
  request.post<ArbitrationManagementVO>({
    url: `${base}/arbitration/query`,
    data,
    signal,
    showErrorMessage: false
  })
export const queryRivenWeekly = (data: RivenWeeklyQuery, signal?: AbortSignal) =>
  request.post<RivenWeeklyManagementVO>({
    url: `${base}/riven-weekly/query`,
    data,
    signal,
    showErrorMessage: false
  })
export const queryKuvaMissions = (data: RuntimeDataQuery, signal?: AbortSignal) =>
  request.post<KuvaMissionManagementVO>({
    url: `${base}/kuva-missions/query`,
    data,
    signal,
    showErrorMessage: false
  })
export const querySteelIncursions = (data: ArbitrationQuery, signal?: AbortSignal) =>
  request.post<SteelIncursionManagementVO>({
    url: `${base}/steel-incursions/query`,
    data,
    signal,
    showErrorMessage: false
  })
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
  prices: Api.Warframe.WorldPriceVO[]
  element?: string
  bonusPercent?: number
  bonusSource?: string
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

/** 价格按周、商品和材料定位，清空仅恢复该材料的来源报价。 */
export interface WeeklyVendorPrice {
  expiry: string
  offerKey: string
  currencyKey: string
  amount: number | null
}

export interface AcrithisOffer {
  editablePrice: boolean
  manualPriceKeys: string[]
  prices: Api.Warframe.WorldPriceVO[]
  key: string
  name: string
  count: number
  imageUrl?: string
}

export interface AcrithisRotation {
  source: string
  expiry: string
  manualKeys: string[]
  limit: number
  selected: AcrithisOffer[]
  options: AcrithisOffer[]
}

const acrithisUrl = `${base}/weapon-vendors/acrithis`
export const queryAcrithis = () => request.post<AcrithisRotation>({ url: acrithisUrl, data: {} })
export const confirmAcrithis = (expiry: string, keys: string[]) =>
  request.post<AcrithisRotation>({ url: `${acrithisUrl}/selection`, data: { expiry, keys } })

export interface NatahgasaRotation {
  expiryInstant: string
  status: string
  offers: {
    key: string
    name: string
    imageUrl?: string
    count: number | null
    multiplier: number | null
    costs: { key: string; name: string; imageUrl?: string; count: number; manualPrice: boolean }[]
  }[]
}

export const queryNatahgasa = () =>
  request.post<NatahgasaRotation>({ url: `${base}/weapon-vendors/natahgasa`, data: {} })

export const changeAcrithisPrice = (data: WeeklyVendorPrice) =>
  request.post<AcrithisRotation>({ url: `${acrithisUrl}/price`, data })

export const changeNatahgasaPrice = (data: WeeklyVendorPrice) =>
  request.post<NatahgasaRotation>({ url: `${base}/weapon-vendors/natahgasa/price`, data })

import request, { ADMIN_API_PREFIX } from '@/utils/http'

export type CommunityDataset =
  | 'alias'
  | 'term'
  | 'riven_alias'
  | 'riven_splice'
  | 'reference_mapping'
  | 'descendia_reward'
export type CommunityValue = Record<string, string | number | boolean | null>
export interface TargetDomainVO {
  code: Api.Warframe.OfficialDataDomain
  label: string
}
/** 由 Java 解析入口下发，新增作用域时不再同步维护前端字典。 */
export interface MappingScopeVO {
  code: string
  label: string
  category: string
  sourceHint: string
  targetHint: string
  multiple: boolean
  sources: string[]
  targetDomains: TargetDomainVO[]
}

export interface CommunityDatasetVO {
  mappingScopes: MappingScopeVO[]
  targetDomains: TargetDomainVO[]
  code: CommunityDataset
  label: string
  description: string
  recordCount: number
  editable: boolean
}
export interface CommunityQuery {
  mappingScope?: string
  keyword?: string
  current?: number
  size?: number
}
export interface CommunityApplyVO {
  previewId: string
  appliedCount: number
}
export interface CommunityRecordVO {
  id: number
  key: string
  value: Record<string, string | number | boolean | null>
  updatedAt: string
  version: number
}
export interface CommunityOperationVO {
  id: string
  key: string
  type: 'ADDED' | 'CHANGED'
  value: CommunityValue
  fields: Record<string, { before: unknown; after: unknown }>
}
export interface CommunityPageVO<T> {
  records: T[]
  current: number
  size: number
  total: number
}
export interface CommunityPendingPreviewVO {
  id: string
  dataset: CommunityDataset
  createdAt: string
  expiresAt: string
  inputCount: number
  addedCount: number
  changedCount: number
  invalidCount: number
}
export interface CommunityImportIssueVO {
  recordNumber: number
  key: string | null
  field: string | null
  message: string
}
export interface CommunityPreviewPageVO {
  id: string
  dataset: CommunityDataset
  createdAt: string
  expiresAt: string
  inputCount: number
  addedCount: number
  changedCount: number
  invalidCount: number
  issues: CommunityImportIssueVO[]
  operations: CommunityPageVO<CommunityOperationVO>
}
const base = `${ADMIN_API_PREFIX}/warframe/community`
export type OfficialTargetVO = Pick<
  Api.Warframe.OfficialRecordVO,
  'bkey' | 'localizedName' | 'officialName'
> & { marketSlugs: string[] }
export const queryCommunityTargets = (data: Api.Warframe.OfficialRecordQuery) =>
  request.post<CommunityPageVO<OfficialTargetVO>>({ url: `${base}/targets/query`, data })
export const getCommunityDatasets = () =>
  request.post<CommunityDatasetVO[]>({ url: `${base}/datasets`, data: {} })
export const getPendingCommunityPreviews = () =>
  request.post<CommunityPendingPreviewVO[]>({ url: `${base}/previews/pending`, data: {} })
export const queryCommunity = (dataset: CommunityDataset, query: CommunityQuery) =>
  request.post<CommunityPageVO<CommunityRecordVO>>({
    url: `${base}/${dataset}/query`,
    data: query
  })
export const previewCommunity = (dataset: CommunityDataset, data: unknown) =>
  request.post<CommunityPreviewPageVO>({ url: `${base}/${dataset}/preview`, data })
export const uploadCommunity = (dataset: CommunityDataset, data: FormData) =>
  request.post<CommunityPreviewPageVO>({ url: `${base}/${dataset}/upload-preview`, data })
export const getCommunityPreview = (dataset: CommunityDataset, id: string, current: number) =>
  request.post<CommunityPreviewPageVO>({
    url: `${base}/${dataset}/preview/${id}?current=${current}&size=20`,
    data: {}
  })
export const getCommunityOperationIds = (dataset: CommunityDataset, id: string) =>
  request.post<string[]>({
    url: `${base}/${dataset}/preview/${encodeURIComponent(id)}/operation-ids`,
    data: {}
  })
export const discardCommunityPreview = (dataset: CommunityDataset, id: string) =>
  request.post<void>({
    url: `${base}/${dataset}/preview/${encodeURIComponent(id)}/discard`,
    data: {}
  })
export const applyCommunity = (
  dataset: CommunityDataset,
  previewId: string,
  selectedOperationIds: string[]
) =>
  request.post<CommunityApplyVO>({
    url: `${base}/${dataset}/apply`,
    data: { previewId, selectedOperationIds }
  })
export const deleteCommunity = (dataset: CommunityDataset, id: number) =>
  request.post<void>({ url: `${base}/${dataset}/records/${id}/delete`, data: {} })
export interface CommunityRivenAttributeVO {
  code: string
  label: string
  effectEn?: string
  negativeOnly?: boolean
  exclusiveTo?: string[]
}
export const getCommunityRivenAttributes = () =>
  request.post<CommunityRivenAttributeVO[]>({ url: `${base}/riven-attributes/query`, data: {} })

export type CircuitTrack = 'NORMAL' | 'HARD'
export interface CircuitChoiceVO {
  key: string
  name: string
  englishName: string | null
  imageUrl: string | null
}
export interface CircuitWeekVO {
  track: CircuitTrack
  weekNumber: number
  version: number
  choices: CircuitChoiceVO[]
  current: boolean
  expectedStart: string | null
}
export interface CircuitWeekDTO {
  track: CircuitTrack
  weekNumber: number
  version: number | null
  itemKeys: string[]
}

export const getCircuitRotation = () =>
  request.post<CircuitWeekVO[]>({
    url: `${base}/circuit-rotation`,
    data: {},
    showErrorMessage: false
  })
export const getCircuitChoices = (track: CircuitTrack, keyword: string) =>
  request.post<CircuitChoiceVO[]>({
    url: `${base}/circuit-rotation/choices`,
    params: { track, keyword },
    data: {}
  })
export const saveCircuitWeek = (data: CircuitWeekDTO) =>
  request.post<void>({ url: `${base}/circuit-rotation/weeks`, data })

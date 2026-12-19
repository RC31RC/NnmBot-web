import request, { ADMIN_API_PREFIX } from '@/utils/http'
import type { AdminTaskSubmission } from './admin-task'

export function fetchGetWarframeOfficialRecords(data: Api.Warframe.OfficialRecordQuery) {
  return request.post<Api.Warframe.OfficialRecordPageVO>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records/query`,
    data
  })
}

export interface OfficialRefreshConflict {
  tasks: Array<{
    taskId: string
    productPath: string | null
    ref: string
    operation: 'REFRESH' | 'APPLY'
    status: string
    updatedAt: string
  }>
  previews: Array<{
    id: string
    productPath: string | null
    ref: string
    status: 'PENDING' | 'APPLYING' | 'PARTIAL_FAILED'
    createdAt: string
    expiresAt: string
  }>
}

export function fetchOfficialRefreshConflicts(productPath?: string) {
  return request.post<OfficialRefreshConflict>({
    url: `${ADMIN_API_PREFIX}/warframe/official/refresh/conflicts`,
    data: { productPath: productPath || null }
  })
}

export function discardAndRestartOfficialRefresh(productPath?: string, ref?: string) {
  return request.post<AdminTaskSubmission>({
    url: `${ADMIN_API_PREFIX}/warframe/official/refresh/discard-and-restart`,
    data: { ref, productPath: productPath || null }
  })
}

export function fetchRefreshWarframeOfficial(productPath: string, ref?: string) {
  return request.post<AdminTaskSubmission>({
    url: `${ADMIN_API_PREFIX}/warframe/official/refresh`,
    data: { ref, productPath }
  })
}

export function fetchRefreshWarframeOfficialAll(ref?: string) {
  return request.post<AdminTaskSubmission>({
    url: `${ADMIN_API_PREFIX}/warframe/official/refresh-all`,
    data: { ref }
  })
}

export function fetchWarframeOfficialFormSchema(domain: Api.Warframe.OfficialDataDomain) {
  return request.post<Api.Warframe.OfficialFormFieldVO[]>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records/form-schema/${domain}`,
    data: {}
  })
}

export function fetchWarframeDatasetVersions() {
  return request.post<Api.Warframe.DatasetVersionVO[]>({
    url: `${ADMIN_API_PREFIX}/warframe/official/versions`,
    data: {}
  })
}

export function fetchWarframeDatasetPreview(id: string) {
  return request.post<Api.Warframe.DatasetPreviewVO>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${encodeURIComponent(id)}`,
    data: {}
  })
}

export function fetchWarframePendingDatasetPreviews() {
  return request.post<Api.Warframe.DatasetPreviewVO[]>({
    url: `${ADMIN_API_PREFIX}/warframe/official/previews/pending`,
    data: {}
  })
}

export function fetchDiscardWarframeDataset(id: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${encodeURIComponent(id)}/discard`,
    data: {}
  })
}

export interface OfficialApplyFile {
  path: string
  status: 'READY' | 'RUNNING' | 'DONE' | 'FAILED'
  addedDone: boolean
  changedDone: boolean
  removedDone: boolean
  attempts: number
  error: string | null
}

export function fetchWarframeApplyFiles(id: string) {
  return request.post<OfficialApplyFile[]>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${encodeURIComponent(id)}/apply-files`,
    data: {}
  })
}

export function retryWarframeApplyFiles(id: string) {
  return request.post<AdminTaskSubmission>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${encodeURIComponent(id)}/apply-retry`,
    data: {}
  })
}

export function fetchWarframeDatasetRecord(id: string, path: string, recordKey: string) {
  const params = new URLSearchParams({ path, recordKey })
  return request.post<Api.Warframe.DatasetRawRecordVO>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${id}/record?${params}`,
    data: {}
  })
}

export function fetchWarframeDatasetChanges(
  id: string,
  path: string,
  current = 1,
  size = 20,
  changeType: 'ADDED' | 'CHANGED' | 'REMOVED' = 'ADDED'
) {
  return request.post<{
    records: Api.Warframe.DatasetRecordChangeVO[]
    current: number
    size: number
    total: number
  }>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${id}/changes?${new URLSearchParams({ path, current: String(current), size: String(size), changeType })}`,
    data: {}
  })
}

export function fetchApplyWarframeDataset(
  id: string,
  selection: {
    changes: Array<{ path: string; recordKey: string; changeType: 'ADDED' | 'CHANGED' | 'REMOVED' }>
    allGroups: Array<{ path: string; changeType: 'ADDED' | 'CHANGED' | 'REMOVED' }>
    excluded: Array<{
      path: string
      recordKey: string
      changeType: 'ADDED' | 'CHANGED' | 'REMOVED'
    }>
  }
) {
  return request.post<AdminTaskSubmission>({
    url: `${ADMIN_API_PREFIX}/warframe/official/preview/${id}/apply`,
    data: selection
  })
}

export function fetchGetWarframeWorldState() {
  return request.post<Api.Warframe.WorldStateManagementVO>({
    url: `${ADMIN_API_PREFIX}/warframe/world-state/query`,
    data: {}
  })
}

export function fetchGetWarframeForumArticles(params: Api.Warframe.ForumArticleQuery) {
  return request.post<Api.Warframe.ForumArticlePageVO>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/query`,
    data: params
  })
}

export function fetchGetWarframeForumArticleOptions() {
  return request.post<Api.Warframe.ForumArticleOptionsVO>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/options`,
    data: {}
  })
}

export function fetchGetWarframeForumArticle(id: string) {
  return request.post<Api.Warframe.ForumArticleVO>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/detail`,
    data: { id }
  })
}

export function fetchCreateWarframeForumArticle(data: Api.Warframe.ForumArticleSaveDTO) {
  return request.post<string>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/create`,
    data
  })
}

export function fetchUpdateWarframeForumArticle(
  id: string,
  data: Api.Warframe.ForumArticleSaveDTO
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/update`,
    data: { ...data, id }
  })
}

export function fetchDeleteWarframeForumArticle(id: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/articles/delete`,
    data: { id }
  })
}

export function fetchGetPublicWarframeForumArticle(id: string) {
  return request.post<Api.Warframe.ForumArticlePublicVO>({
    url: `/api/public/warframe/forum/articles/${encodeURIComponent(id)}`
  })
}

export function fetchUploadWarframeForumFile(file: File) {
  const data = new FormData()
  data.append('file', file)
  return request.post<Api.Warframe.ForumFileVO>({
    url: `${ADMIN_API_PREFIX}/warframe/forum/files/upload`,
    data
  })
}

export function fetchMemberSubscriptions(groupId: number, memberId: number) {
  return request.post<Api.Warframe.MemberSubscriptionVO[]>({
    url: `${ADMIN_API_PREFIX}/warframe/groups/${groupId}/members/${memberId}/subscriptions/query`,
    data: {}
  })
}

export function fetchMemberSubscriptionTopics(groupId: number, memberId: number) {
  return request.post<Api.Warframe.MemberSubscriptionTopicVO[]>({
    url: `${ADMIN_API_PREFIX}/warframe/groups/${groupId}/members/${memberId}/subscriptions/topics`,
    data: {}
  })
}

export function fetchCreateMemberSubscription(
  groupId: number,
  memberId: number,
  data: { type: string; condition?: string }
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/groups/${groupId}/members/${memberId}/subscriptions/create`,
    data
  })
}

export function fetchUpdateMemberSubscription(
  groupId: number,
  memberId: number,
  ruleId: number,
  data: { enabled: boolean; notifyEnabled: boolean }
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/groups/${groupId}/members/${memberId}/subscriptions/${ruleId}/update`,
    data
  })
}

export function fetchDeleteMemberSubscription(groupId: number, memberId: number, ruleId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/groups/${groupId}/members/${memberId}/subscriptions/${ruleId}/delete`
  })
}

export function fetchWarframeOfficialDetail(id: number) {
  return request.post<Api.Warframe.OfficialRecordVO>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records/${id}/detail`,
    data: {}
  })
}
export function saveWarframeOfficialTree(
  id: number | undefined,
  data: Api.Warframe.OfficialRecordSaveDTO
) {
  return request.post<number>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records${id === undefined ? '' : `/${id}`}`,
    data
  })
}
export function deleteWarframeOfficialTree(id: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records/${id}/delete`,
    data: {}
  })
}

export function fetchWarframeOfficialOverview(domain: Api.Warframe.OfficialDataDomain) {
  return request.post<Api.Warframe.OfficialDatasetOverviewVO>({
    url: `${ADMIN_API_PREFIX}/warframe/official/records/overview/${domain}`
  })
}

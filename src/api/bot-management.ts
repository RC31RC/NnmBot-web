import request, { ADMIN_API_PREFIX } from '@/utils/http'
import { consumeSseStream, sseUrl } from '@/utils/http/sse'

export interface BotInstanceStatusEvent {
  instanceId: string
  platform: Api.BotManage.BotPlatform
  botAccountId: string
  status: Api.BotManage.RuntimeStatus
  statusChangedAt?: string
  lastError?: string
}

/**
 * 订阅机器人实例状态变化。服务端连接建立时会先发送全部当前快照。
 */
export function consumeBotInstanceStatusStream(
  onEvent: (event: BotInstanceStatusEvent) => void,
  signal?: AbortSignal
) {
  return consumeSseStream<BotInstanceStatusEvent>(
    sseUrl(`${ADMIN_API_PREFIX}/bot-instances/events`),
    {
      signal,
      onEvent: ({ event, data }) => {
        if (event === 'status') onEvent(data)
      }
    }
  )
}

export function fetchGetBotInstanceList() {
  return request.post<Api.BotManage.BotInstance[]>({
    url: `${ADMIN_API_PREFIX}/bot-instances/query`,
    data: {}
  })
}

export function fetchCreateOneBot(data: Api.BotManage.OneBotSaveRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-instances/onebot`, data })
}

export function fetchUpdateOneBot(id: number, data: Api.BotManage.OneBotSaveRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-instances/onebot/${id}/update`, data })
}

export function fetchCreateQqOfficial(data: Api.BotManage.QqOfficialSaveRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-instances/qq-official`, data })
}

export function fetchUpdateQqOfficial(id: number, data: Api.BotManage.QqOfficialSaveRequest) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-instances/qq-official/${id}/update`,
    data
  })
}

export function fetchDeleteBotInstance(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-instances/${id}/delete` })
}

export function fetchStartBotInstance(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-instances/${id}/start` })
}

export function fetchStopBotInstance(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-instances/${id}/stop` })
}

export function fetchUpdateBotInstanceRobotRoles(
  id: number,
  data: Api.BotManage.BotInstanceRobotRoleSaveRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-instances/${id}/robot-roles/update`,
    data
  })
}

export function fetchProbeOneBot(data: Api.BotManage.OneBotProbeRequest) {
  return request.post<Api.BotManage.OneBotProbeResponse>({
    url: `${ADMIN_API_PREFIX}/bot-instances/onebot/probe`,
    data
  })
}

export function fetchGetBotCommandList() {
  return request.post<Api.BotManage.BotCommand[]>({
    url: `${ADMIN_API_PREFIX}/bot-commands/query`,
    data: {}
  })
}

export function fetchUpdateBotCommand(code: string, data: Api.BotManage.BotCommandSaveRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-commands/${code}/update`, data })
}

export function fetchGetBotCommandCost(code: string) {
  return request.post<Api.BotManage.BotCommandCost>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/cost/query`,
    data: {}
  })
}

export function fetchUpdateBotCommandCost(
  code: string,
  data: Api.BotManage.BotCommandCostSaveRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/cost/update`,
    data
  })
}

export function fetchGetBotCommandRoles(code: string) {
  return request.post<Api.BotManage.BotCommandRole[]>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/robot-roles/query`,
    data: {}
  })
}

export function fetchUpdateBotCommandRoles(
  code: string,
  data: Api.BotManage.BotCommandRoleSaveRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/robot-roles/update`,
    data
  })
}

export function fetchGetBotRobotRoleList() {
  return request.post<Api.BotManage.BotRobotRole[]>({
    url: `${ADMIN_API_PREFIX}/bot-robot-roles/query`,
    data: {}
  })
}

export function fetchCreateBotRobotRole(data: Api.BotManage.BotRobotRoleSaveRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-robot-roles`, data })
}

export function fetchUpdateBotRobotRole(id: number, data: Api.BotManage.BotRobotRoleSaveRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-robot-roles/${id}/update`, data })
}

export function fetchDeleteBotRobotRole(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-robot-roles/${id}/delete` })
}

export function fetchGetBotTemplateThemes() {
  return request.post<Api.BotManage.BotTemplateTheme[]>({
    url: `${ADMIN_API_PREFIX}/bot-templates/themes/query`
  })
}

export function fetchCreateBotTemplateTheme(data: Api.BotManage.BotTemplateThemeSaveRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-templates/themes`, data })
}

export function fetchUpdateBotTemplateTheme(
  id: number,
  data: Api.BotManage.BotTemplateThemeSaveRequest
) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-templates/themes/${id}/update`, data })
}

export function fetchDeleteBotTemplateTheme(id: number, replacementThemeId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-templates/themes/${id}/delete`,
    data: { replacementThemeId }
  })
}

export function fetchGetBotTemplateLibrary() {
  return request.post<Api.BotManage.BotTemplateThemeTemplates[]>({
    url: `${ADMIN_API_PREFIX}/bot-templates/query`,
    data: {}
  })
}

export function fetchUploadBotTemplateAsset(themeId: number, file: File) {
  const data = new FormData()
  data.append('file', file)
  return request.post<Api.BotManage.BotTemplateAsset>({
    url: `${ADMIN_API_PREFIX}/bot-templates/themes/${themeId}/assets`,
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

export function fetchGetBotTemplateAssets(themeId: number) {
  return request.post<Api.BotManage.BotTemplateAsset[]>({
    url: `${ADMIN_API_PREFIX}/bot-templates/themes/${themeId}/assets/query`
  })
}

export function fetchDeleteBotTemplateAsset(themeId: number, assetId: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-templates/themes/${themeId}/assets/${encodeURIComponent(assetId)}/delete`
  })
}

export function fetchCreateBotTemplate(data: Api.BotManage.BotTemplateSaveRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-templates`, data })
}

export function fetchUpdateBotTemplate(id: number, data: Api.BotManage.BotTemplateSaveRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-templates/${id}/update`, data })
}

export function fetchDeleteBotTemplate(id: number, replacementTemplateId?: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-templates/${id}/delete`,
    data: { replacementTemplateId }
  })
}

export function fetchGetBotGroupList() {
  return request.post<Api.BotManage.BotGroup[]>({
    url: `${ADMIN_API_PREFIX}/bot-groups/query`,
    data: {}
  })
}

export function fetchSendBotGroupNotification(data: Api.BotManage.BotGroupNotificationRequest) {
  return request.post<Api.BotManage.BotNotificationJob>({
    url: `${ADMIN_API_PREFIX}/bot-groups/notifications`,
    data
  })
}

export function fetchPreviewBotGroupNotification(data: Api.BotManage.BotGroupNotificationRequest) {
  return request.post<Api.BotManage.BotNotificationPreview[]>({
    url: `${ADMIN_API_PREFIX}/bot-groups/notifications/preview`,
    data
  })
}

export function fetchUploadBotNotificationResource(file: File) {
  const data = new FormData()
  data.append('file', file)
  return request.post<Api.BotManage.BotNotificationResource>({
    url: `${ADMIN_API_PREFIX}/bot-notification-resources`,
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

export function fetchDeleteBotNotificationResource(id: string) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-notification-resources/${id}/delete` })
}

export function fetchCreateBotGroup(data: Api.BotManage.BotGroupCreateRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-groups`, data })
}

export function fetchPreviewBotGroupUpdate(id: number, data: Api.BotManage.BotGroupUpdateRequest) {
  return request.post<Api.BotManage.BotGroupBindingPreview>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${id}/preview`,
    data
  })
}

export function fetchUpdateBotGroup(id: number, data: Api.BotManage.BotGroupUpdateRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-groups/${id}/update`, data })
}

export function fetchDeleteBotGroup(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-groups/${id}/delete` })
}

export function fetchPreviewBotGroupBinding(
  id: number,
  data: Api.BotManage.BotGroupBotSaveRequest
) {
  return request.post<Api.BotManage.BotGroupBindingPreview>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${id}/bots/preview`,
    data
  })
}

export function fetchPreviewBotGroupBindingUpdate(
  groupId: number,
  bindingId: number,
  data: Api.BotManage.BotGroupBotUpdateRequest
) {
  return request.post<Api.BotManage.BotGroupBindingPreview>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/bots/${bindingId}/preview`,
    data
  })
}

export function fetchBindBotGroupBot(id: number, data: Api.BotManage.BotGroupBotSaveRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-groups/${id}/bots`, data })
}

export function fetchUnbindBotGroupBot(groupId: number, bindingId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/bots/${bindingId}/delete`
  })
}

export function fetchUpdateBotGroupBot(
  groupId: number,
  bindingId: number,
  data: Api.BotManage.BotGroupBotUpdateRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/bots/${bindingId}/update`,
    data
  })
}

export function fetchGetBotGroupMembers(id: number) {
  return request.post<Api.BotManage.BotGroupMember[]>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${id}/members/query`,
    data: {}
  })
}

export function fetchUpdateBotGroupMember(
  groupId: number,
  memberId: number,
  data: Api.BotManage.BotGroupMemberUpdateRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/members/${memberId}/update`,
    data
  })
}

export function fetchDeleteBotGroupMember(groupId: number, memberId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/members/${memberId}/delete`
  })
}

export function fetchUpdateBotGroupMemberPoints(
  groupId: number,
  memberId: number,
  data: Api.BotManage.BotGroupMemberPointsUpdateRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-groups/${groupId}/members/${memberId}/points/update`,
    data
  })
}

export function fetchGetBotCommandSystemRoleIds(code: string) {
  return request.post<number[]>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/system-role-ids/query`,
    data: {}
  })
}

export function fetchUpdateBotCommandSystemRoles(
  code: string,
  data: Api.BotManage.BotCommandSystemRoleSaveRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-commands/${code}/system-roles/update`,
    data
  })
}

export function fetchGetBotScopeList() {
  return request.post<Api.BotManage.BotScope[]>({
    url: `${ADMIN_API_PREFIX}/bot-scopes/query`,
    data: {}
  })
}

export function fetchDiscoverBotScopes() {
  return request.post<Api.BotManage.BotScopeDiscovery[]>({
    url: `${ADMIN_API_PREFIX}/bot-scopes/discovery/query`,
    data: {}
  })
}

export function fetchCreateBotScope(data: Api.BotManage.BotScopeCreateRequest) {
  return request.post<number>({ url: `${ADMIN_API_PREFIX}/bot-scopes`, data })
}

export function fetchUpdateBotScope(id: number, data: Api.BotManage.BotScopeUpdateRequest) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-scopes/${id}/update`, data })
}

export function fetchDeleteBotScope(id: number) {
  return request.post<void>({ url: `${ADMIN_API_PREFIX}/bot-scopes/${id}/delete` })
}

export function fetchGetBotScopeMembers(id: number) {
  return request.post<Api.BotManage.BotScopeMember[]>({
    url: `${ADMIN_API_PREFIX}/bot-scopes/${id}/members/query`,
    data: {}
  })
}

export function fetchUpdateBotScopeMember(
  scopeId: number,
  memberId: number,
  data: Api.BotManage.BotScopeMemberUpdateRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/bot-scopes/${scopeId}/members/${memberId}/update`,
    data
  })
}

export function fetchGetBotNotificationJobs() {
  return request.post<Api.BotManage.BotNotificationJob[]>({
    url: `${ADMIN_API_PREFIX}/bot-groups/notifications/query`
  })
}
export function fetchCancelBotNotificationJob(id: string) {
  return request.post<Api.BotManage.BotNotificationJob>({
    url: `${ADMIN_API_PREFIX}/bot-groups/notifications/${id}/cancel`
  })
}

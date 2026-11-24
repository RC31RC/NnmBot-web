import request, { ADMIN_API_PREFIX } from '@/utils/http'
import { AppRouteRecord } from '@/types/router'

export function fetchGetUserList(params: Api.SystemManage.UserSearchParams) {
  return request.post<Api.SystemManage.UserList>({
    url: `${ADMIN_API_PREFIX}/users/query`,
    data: params
  })
}

export function fetchCreateUser(data: Api.SystemManage.UserSaveRequest) {
  return request.post<number>({
    url: `${ADMIN_API_PREFIX}/users`,
    data
  })
}

export function fetchUpdateUser(userId: number, data: Api.SystemManage.UserSaveRequest) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/users/${userId}/update`,
    data
  })
}

export function fetchUpdateUserStatus(userId: number, enabled: boolean) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/users/${userId}/status/update`,
    data: { enabled }
  })
}

export function fetchGetRoleList(params: Api.SystemManage.RoleSearchParams) {
  return request.post<Api.SystemManage.RoleList>({
    url: `${ADMIN_API_PREFIX}/roles/query`,
    data: params
  })
}

export function fetchCreateRole(data: Api.SystemManage.RoleSaveRequest) {
  return request.post<number>({
    url: `${ADMIN_API_PREFIX}/roles`,
    data
  })
}

export function fetchUpdateRole(roleId: number, data: Api.SystemManage.RoleSaveRequest) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/roles/${roleId}/update`,
    data
  })
}

export function fetchDeleteRole(roleId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/roles/${roleId}/delete`
  })
}

export function fetchGetRoleGrants(roleId: number) {
  return request.post<Api.SystemManage.RoleGrantResponse>({
    url: `${ADMIN_API_PREFIX}/roles/${roleId}/grants/query`,
    data: {}
  })
}

export function fetchUpdateRoleGrants(roleId: number, data: Api.SystemManage.RoleGrantRequest) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/roles/${roleId}/grants/update`,
    data
  })
}

export function fetchGetMenuList() {
  return request.post<AppRouteRecord[]>({
    url: `${ADMIN_API_PREFIX}/menus/query`,
    data: {}
  })
}

export function fetchGetAllMenuList() {
  return request.post<AppRouteRecord[]>({
    url: `${ADMIN_API_PREFIX}/menus/all/query`,
    data: {}
  })
}

export function fetchCreateMenu(data: Api.SystemManage.MenuSaveRequest) {
  return request.post<number>({
    url: `${ADMIN_API_PREFIX}/menus`,
    data
  })
}

export function fetchUpdateMenu(menuId: number, data: Api.SystemManage.MenuSaveRequest) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/menus/${menuId}/update`,
    data
  })
}

export function fetchDeleteMenu(menuId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/menus/${menuId}/delete`
  })
}

export function fetchCreatePermission(data: Api.SystemManage.PermissionSaveRequest) {
  return request.post<number>({
    url: `${ADMIN_API_PREFIX}/permissions`,
    data
  })
}

export function fetchUpdatePermission(
  permissionId: number,
  data: Api.SystemManage.PermissionSaveRequest
) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/permissions/${permissionId}/update`,
    data
  })
}

export function fetchDeletePermission(permissionId: number) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/permissions/${permissionId}/delete`
  })
}

export function fetchGetOperationLogList(params: Api.SystemManage.OperationLogSearchParams) {
  return request.post<Api.SystemManage.OperationLogList>({
    url: `${ADMIN_API_PREFIX}/operation-logs/query`,
    data: params
  })
}

export function fetchGetSessionList() {
  return request.post<Api.SystemManage.SessionItem[]>({
    url: `${ADMIN_API_PREFIX}/sessions/query`,
    data: {}
  })
}

export function fetchKickoutSession(token: string) {
  return request.post<void>({
    url: `${ADMIN_API_PREFIX}/sessions/${encodeURIComponent(token)}/delete`
  })
}

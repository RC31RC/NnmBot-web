import request, { ADMIN_API_PREFIX } from '@/utils/http'

const path = `${ADMIN_API_PREFIX}/me`

export function fetchUserProfile() {
  return request.post<Api.SystemManage.UserProfile>({ url: `${path}/profile/query` })
}

export function updateUserProfile(data: Api.SystemManage.UserProfileFields) {
  return request.post<Api.SystemManage.UserProfile>({ url: `${path}/profile/update`, data })
}

export function updateOwnPassword(currentPassword: string, newPassword: string) {
  return request.post<void>({
    url: `${path}/password/update`,
    data: { currentPassword, newPassword }
  })
}

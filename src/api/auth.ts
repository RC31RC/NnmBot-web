import request, { ADMIN_API_PREFIX } from '@/utils/http'
import { useUserStore } from '@/store/modules/user'

/**
 * 登录
 * @param params 登录参数
 * @returns 登录响应
 */
export function fetchLogin(params: Api.Auth.LoginParams) {
  return request.post<Api.Auth.LoginResponse>({
    url: `${ADMIN_API_PREFIX}/auth/login`,
    data: params,
    skipAuthRefresh: true
  })
}

/** 用户主动退出时撤销当前会话，并立即清空浏览器状态。 */
export function signOut() {
  const user = useUserStore()
  const token = user.accessToken
  if (token) {
    void request
      .post<void>({
        url: `${ADMIN_API_PREFIX}/auth/logout`,
        headers: { Authorization: `Bearer ${token}` },
        skipAuthRefresh: true,
        showErrorMessage: false,
        timeout: 5000
      })
      .catch(() => undefined)
  }
  user.logOut()
}

/**
 * 获取用户信息
 * @returns 用户信息
 */
export function fetchGetUserInfo() {
  return request.post<Api.Auth.UserInfo>({
    url: `${ADMIN_API_PREFIX}/me`,
    data: {}
    // 自定义请求头
    // headers: {
    //   'X-Custom-Header': 'your-custom-value'
    // }
  })
}

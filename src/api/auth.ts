import request, { ADMIN_API_PREFIX, withSessionLock } from '@/utils/http'
import { isHttpError } from '@/utils/http/error'
import { ApiStatus } from '@/utils/http/status'
import { $t } from '@/locales'
import { useUserStore } from '@/store/modules/user'

/**
 * 登录
 * @param params 登录参数
 * @returns 登录响应
 */
export function fetchLogin(params: Api.Auth.LoginParams) {
  return withSessionLock(async () => {
    const session = await request.post<Api.Auth.LoginResponse>({
      url: `${ADMIN_API_PREFIX}/auth/login`,
      data: params,
      withCredentials: true,
      skipAuthRefresh: true
    })
    if (
      !session?.token ||
      !session.sessionId ||
      !Number.isInteger(session.expiresInSeconds) ||
      session.expiresInSeconds <= 0
    ) {
      throw new Error('登录响应缺少有效的令牌信息')
    }
    return session
  })
}

/** 立即清空本地状态。若换票正在进行，等待新 Cookie 生效再注销同一设备。 */
export function signOut() {
  const user = useUserStore()
  const sessionId = user.sessionId
  user.logOut()
  if (sessionId) {
    void withSessionLock(() =>
      request.post<void>({
        url: `${ADMIN_API_PREFIX}/auth/logout`,
        headers: { 'X-Nnm-Session': sessionId },
        withCredentials: true,
        skipAuthRefresh: true,
        showErrorMessage: false,
        timeout: 5000
      })
    ).catch((error: unknown) => {
      if (isHttpError(error) && error.code === ApiStatus.unauthorized) return
      ElMessage.warning($t('common.logoutUnconfirmed'))
    })
  }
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

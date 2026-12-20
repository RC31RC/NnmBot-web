/**
 * HTTP 请求封装模块
 * 基于 Axios 封装的 HTTP 请求工具，提供统一的请求/响应处理
 *
 * ## 主要功能
 *
 * - 请求/响应拦截器（自动添加 Token、统一错误处理）
 * - 管理请求开始前续期，续期被明确拒绝时结束会话
 * - 请求失败自动重试（可配置）
 * - 统一的成功/错误消息提示
 * - 支持 GET/POST/PUT/DELETE 等常用方法
 *
 * @module utils/http
 * @author Art Design Pro Team
 */

import axios, {
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig
} from 'axios'
import { useUserStore } from '@/store/modules/user'
import { StorageConfig } from '@/utils/storage/storage-config'
import { ApiStatus } from './status'
import { HttpError, handleError, showError, showSuccess, type ErrorResponse } from './error'
import { $t } from '@/locales'
import { BaseResponse } from '@/types'

/** 请求配置常量 */
const REQUEST_TIMEOUT = 60_000
const MAX_RETRIES = 0
const RETRY_DELAY = 1000
const AUTH_RETRY_DELAY = 30_000

export interface RequestSession {
  token: string
  sessionId: string
  renewAt: number
}

let renewal: { token: string; promise: Promise<void> } | undefined
let renewalFailure: { token: string; retryAt: number } | undefined

interface ExtendedAxiosRequestConfig extends AxiosRequestConfig {
  showErrorMessage?: boolean
  showSuccessMessage?: boolean
  skipAuthRefresh?: boolean
  authSession?: RequestSession
  authRetried?: boolean
}

export const API_BASE_PATH = String(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const ADMIN_API_PREFIX = String(
  import.meta.env.VITE_ADMIN_API_PREFIX || '/api/admin'
).replace(/\/$/, '')

/** Axios实例 */
const axiosInstance = axios.create({
  timeout: REQUEST_TIMEOUT,
  baseURL: API_BASE_PATH,
  withCredentials: String(import.meta.env.VITE_WITH_CREDENTIALS || 'false') === 'true',
  validateStatus: (status) => status >= 200 && status < 300,
  transformResponse: [
    (data, headers) => {
      const contentType = headers['content-type']
      if (contentType?.includes('application/json')) {
        try {
          return JSON.parse(data)
        } catch {
          return data
        }
      }
      return data
    }
  ]
})

/** 请求拦截器 */
axiosInstance.interceptors.request.use(
  async (request: InternalAxiosRequestConfig & ExtendedAxiosRequestConfig) => {
    if (!request.skipAuthRefresh && request.url?.startsWith(`${ADMIN_API_PREFIX}/`)) {
      request.authSession = await getRequestSession(request.authSession?.sessionId)
      if (request.authSession.token) {
        request.headers.set('Authorization', `Bearer ${request.authSession.token}`)
      }
    }

    if (request.data && !(request.data instanceof FormData) && !request.headers['Content-Type']) {
      request.headers.set('Content-Type', 'application/json')
      request.data = JSON.stringify(request.data)
    }

    return request
  },
  (error) => {
    showError(createHttpError($t('httpMsg.requestConfigError'), ApiStatus.error))
    return Promise.reject(error)
  }
)

/** 响应拦截器 */
axiosInstance.interceptors.response.use(
  async (response: AxiosResponse<BaseResponse>) => {
    const { code, message } = response.data
    if (code === ApiStatus.success) return response
    if (code === ApiStatus.unauthorized) {
      return retryAfterRefresh(
        response.config as ExtendedAxiosRequestConfig,
        createHttpError(message || $t('httpMsg.unauthorized'), ApiStatus.unauthorized)
      )
    }
    throw createHttpError(message || $t('httpMsg.requestFailed'), code)
  },
  async (error: AxiosError | HttpError) => {
    if (error instanceof HttpError) throw error
    if (error.response?.status === ApiStatus.unauthorized) {
      return retryAfterRefresh(
        error.config as ExtendedAxiosRequestConfig,
        createHttpError(
          (error.response.data as ErrorResponse | undefined)?.message || $t('httpMsg.unauthorized'),
          ApiStatus.unauthorized
        )
      )
    }
    return handleError(error as AxiosError<ErrorResponse>)
  }
)

/** 统一创建HttpError */
function createHttpError(message: string, code: number) {
  return new HttpError(message, code)
}

const readSession = (): RequestSession => {
  const { accessToken, sessionId, tokenRenewAt } = useUserStore()
  return { token: accessToken, sessionId, renewAt: tokenRenewAt }
}

const unauthorized = () => createHttpError($t('httpMsg.unauthorized'), ApiStatus.unauthorized)

/** 同源标签页串行修改刷新 Cookie，避免旧响应覆盖刚登录的账号。 */
export function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('nnm-admin-auth', task) : task()
}

function renewSession(previous: RequestSession): Promise<void> {
  const { token, sessionId } = previous
  if (renewal?.token === token) return renewal.promise

  const promise = withSessionLock(async () => {
    const user = useUserStore()
    if (user.sessionId !== sessionId) throw unauthorized()
    if (user.accessToken !== token) return
    // 在等待锁期间另一个标签页可能已换票。仅接收同一登录周期的数据。
    const stored = JSON.parse(
      localStorage.getItem(StorageConfig.generateStorageKey('user')) || '{}'
    )
    if (stored.sessionId === sessionId && stored.accessToken && stored.accessToken !== token) {
      user.$hydrate()
      return
    }
    if (!sessionId) throw unauthorized()
    const { data } = await axiosInstance.post<BaseResponse<Api.Auth.LoginResponse>>(
      `${ADMIN_API_PREFIX}/auth/refresh`,
      {},
      {
        skipAuthRefresh: true,
        headers: { 'X-Nnm-Session': sessionId },
        withCredentials: true,
        timeout: 5000
      } as ExtendedAxiosRequestConfig
    )
    const session = data.data
    if (
      !session?.token ||
      session.sessionId !== sessionId ||
      !Number.isInteger(session.expiresInSeconds) ||
      session.expiresInSeconds <= 0
    ) {
      throw createHttpError('续期响应缺少有效的令牌信息', ApiStatus.internalServerError)
    }
    if (user.sessionId === sessionId && user.accessToken === token) {
      user.setToken(session)
      user.$persist()
      renewalFailure = undefined
    }
  })
    .catch((error: unknown) => {
      const user = useUserStore()
      if (user.sessionId === sessionId && user.accessToken === token) {
        if (error instanceof HttpError && error.code === ApiStatus.unauthorized) {
          showError(error)
          user.logOut()
        } else {
          renewalFailure = { token, retryAt: Date.now() + AUTH_RETRY_DELAY }
        }
      }
      throw error
    })
    .finally(() => {
      if (renewal?.promise === promise) renewal = undefined
    })

  renewal = { token, promise }
  return promise
}

/** 普通请求和 SSE 共用活动续期，临时不可用时仍尝试现有令牌。 */
export async function getRequestSession(expectedId?: string): Promise<RequestSession> {
  const current = readSession()
  if (expectedId !== undefined && current.sessionId !== expectedId) throw unauthorized()
  const { token, renewAt } = current
  const now = Date.now()
  if (
    token &&
    renewAt <= now &&
    (renewalFailure?.token !== token || renewalFailure.retryAt <= now)
  ) {
    try {
      await renewSession(current)
    } catch (error) {
      if (error instanceof HttpError && error.code === ApiStatus.unauthorized) throw error
    }
    return sameSession(current)
  }
  return current
}

/** 换票可以改变访问令牌，但不得把原请求重放到另一个登录会话。 */
function sameSession(previous: RequestSession): RequestSession {
  const latest = readSession()
  if (!latest.token || latest.sessionId !== previous.sessionId) throw unauthorized()
  return latest
}

export async function renewAfterUnauthorized(previous: RequestSession): Promise<RequestSession> {
  const current = sameSession(previous)
  if (current.token === previous.token) await renewSession(previous)
  return sameSession(previous)
}

async function retryAfterRefresh(config: ExtendedAxiosRequestConfig | undefined, error: HttpError) {
  if (!config?.authSession?.token || config.skipAuthRefresh || config.authRetried) throw error
  await renewAfterUnauthorized(config.authSession)
  return axiosInstance.request({
    ...config,
    authRetried: true
  } as ExtendedAxiosRequestConfig)
}

/** 是否需要重试 */
function shouldRetry(statusCode: number) {
  return [
    ApiStatus.requestTimeout,
    ApiStatus.internalServerError,
    ApiStatus.badGateway,
    ApiStatus.serviceUnavailable,
    ApiStatus.gatewayTimeout
  ].includes(statusCode)
}

/** 请求重试逻辑 */
async function retryRequest<T>(
  config: ExtendedAxiosRequestConfig,
  retries: number = MAX_RETRIES
): Promise<T> {
  try {
    return await request<T>(config)
  } catch (error) {
    if (retries > 0 && error instanceof HttpError && shouldRetry(error.code)) {
      await delay(RETRY_DELAY)
      return retryRequest<T>(config, retries - 1)
    }
    throw error
  }
}

/** 延迟函数 */
function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 请求函数 */
async function request<T = any>(config: ExtendedAxiosRequestConfig): Promise<T> {
  // POST | PUT 参数自动填充
  if (
    ['POST', 'PUT'].includes(config.method?.toUpperCase() || '') &&
    config.params &&
    !config.data
  ) {
    config.data = config.params
    config.params = undefined
  }

  try {
    const res = await axiosInstance.request<BaseResponse<T>>(config)

    // 显示成功消息
    if (config.showSuccessMessage && res.data.message) {
      showSuccess(res.data.message)
    }

    return res.data.data as T
  } catch (error) {
    if (
      error instanceof HttpError &&
      (config.skipAuthRefresh || error.code !== ApiStatus.unauthorized)
    ) {
      const showMsg = config.showErrorMessage !== false
      showError(error, showMsg)
    }
    return Promise.reject(error)
  }
}

/** API方法集合 */
const api = {
  get<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'GET' })
  },
  post<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'POST' })
  },
  put<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'PUT' })
  },
  del<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'DELETE' })
  },
  request<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>(config)
  }
}

export default api

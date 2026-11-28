import axios, { type InternalAxiosRequestConfig } from 'axios'

let accessToken: string | null = null
let refreshToken: string | null = null
let onTokensRefreshed: ((tokens: AuthTokens) => void) | null = null
let onRefreshFailed: (() => void) | null = null
let refreshRequest: Promise<string> | null = null

type AuthTokens = {
  token: string
  refreshToken: string
  username: string
}

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
}

export function setApiTokens(token: string | null, nextRefreshToken: string | null) {
  accessToken = token
  refreshToken = nextRefreshToken
}

export function setAuthSessionHandlers(
  onRefreshed: (tokens: AuthTokens) => void,
  onFailed: () => void,
) {
  onTokensRefreshed = onRefreshed
  onRefreshFailed = onFailed
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

const refreshClient = axios.create({
  baseURL: api.defaults.baseURL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      return Promise.reject(error)
    }

    const request = error.config as RetriableRequestConfig
    const url = request.url ?? ''
    if (
      request._retry
      || url.endsWith('/auth/login')
      || url.endsWith('/auth/register')
      || url.endsWith('/auth/refresh')
      || url.endsWith('/auth/logout')
    ) {
      return Promise.reject(error)
    }

    if (!refreshToken) {
      onRefreshFailed?.()
      return Promise.reject(error)
    }

    request._retry = true
    try {
      if (!refreshRequest) {
        refreshRequest = refreshClient
          .post<AuthTokens>('/auth/refresh', { refreshToken })
          .then(({ data }) => {
            setApiTokens(data.token, data.refreshToken)
            onTokensRefreshed?.(data)
            return data.token
          })
      }

      const newAccessToken = await refreshRequest
      request.headers.Authorization = `Bearer ${newAccessToken}`
      return await api.request(request)
    } catch (refreshError) {
      setApiTokens(null, null)
      onRefreshFailed?.()
      return Promise.reject(refreshError)
    } finally {
      refreshRequest = null
    }
  },
)

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { api, setApiTokens, setAuthSessionHandlers } from '../lib/api'

type AuthResponse = {
  token: string
  refreshToken: string
  username: string
}

type AuthState = {
  accessToken: string | null
  refreshToken: string | null
  username: string | null
  login: (username: string, password: string) => Promise<void>
  clearSession: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      username: null,
      login: async (username, password) => {
        const response = await api.post<AuthResponse>('/auth/login', { username, password })
        set({
          accessToken: response.data.token,
          refreshToken: response.data.refreshToken,
          username: response.data.username,
        })
        setApiTokens(response.data.token, response.data.refreshToken)
      },
      clearSession: () => {
        set({ accessToken: null, refreshToken: null, username: null })
        setApiTokens(null, null)
      },
    }),
    {
      name: 'metering-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ accessToken, refreshToken, username }) => ({ accessToken, refreshToken, username }),
      onRehydrateStorage: () => (state) => {
        setApiTokens(state?.accessToken ?? null, state?.refreshToken ?? null)
      },
    },
  ),
)

setAuthSessionHandlers(
  (tokens) => {
    useAuthStore.setState({
      accessToken: tokens.token,
      refreshToken: tokens.refreshToken,
      username: tokens.username,
    })
  },
  () => useAuthStore.getState().clearSession(),
)

/** Signed-in user and token, kept in localStorage between visits. */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authAPI, setSessionExpiredHandler, setToken } from '../services/api'
import { queryClient } from '../services/queryClient'
import { clearOfflineCache } from '../utils/offlineCache'

const useAuthStore = create(persist(
  (set) => {
    const signIn = async (request) => {
      const { data } = await request
      setToken(data.token)
      set({ user: data.user, token: data.token })
    }
    return {
      user: null,
      token: null,
      login: (email, password) => signIn(authAPI.login({ email, password })),
      register: (name, email, password) => signIn(authAPI.register({ name, email, password })),
      setUser: (user) => set({ user }),
      /** Also drops everything cached for this user, so the next person on the device cannot see it. */
      logout: () => {
        setToken(null)
        set({ user: null, token: null })
        queryClient.clear()
        clearOfflineCache()
      },
    }
  },
  {
    name: 'tripzy-session',
    partialize: ({ user, token }) => ({ user, token }),
    onRehydrateStorage: () => (state) => setToken(state?.token),
  }
))

setSessionExpiredHandler(() => {
  if (useAuthStore.getState().token) useAuthStore.getState().logout()
})

export default useAuthStore

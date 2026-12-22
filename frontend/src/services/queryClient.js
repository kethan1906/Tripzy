import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Requests are attempted even when the browser reports no connection, so saved copies can answer.
      networkMode: 'always',
      retry: (failures, error) => failures < 1 && (error.response?.status ?? 500) >= 500,
    },
    mutations: { networkMode: 'always' },
  },
})

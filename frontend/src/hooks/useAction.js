import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { errorMessage } from '../utils/format'

/**
 * A mutation that reports failure as a toast and refreshes the listed queries.
 * `success` is a message, or a function of the response data that returns one.
 */
export const useAction = (mutationFn, { refresh = [], success, onSuccess } = {}) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (response, variables) => {
      refresh.forEach((queryKey) => client.invalidateQueries({ queryKey }))
      const message = typeof success === 'function' ? success(response.data) : success
      if (message) toast.success(message)
      onSuccess?.(response.data, variables)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}

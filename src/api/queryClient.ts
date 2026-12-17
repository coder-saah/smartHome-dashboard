import { QueryClient, type VueQueryPluginOptions } from '@tanstack/vue-query'
import { isRetryableError } from './http'

/**
 * One cache for the app. The defaults below are the ones worth stating
 * explicitly because an ops dashboard wants different behaviour from a
 * content site: figures on screen should be recent, but a tab left open
 * on a phone in a stockroom should not hammer the API.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Ten minutes of freshness. Every write in the app invalidates what it
      // changed, so this only bounds how long a change made elsewhere (another
      // device) takes to show. Inside it, a tab switch or a route back serves the
      // cache without a request.
      staleTime: 10 * 60_000,
      // Kept for fifteen minutes after the last watcher unmounts — longer than
      // staleTime, so data is never dropped while it is still fresh, and coming
      // back paints instantly and revalidates behind the paint.
      gcTime: 15 * 60_000,
      // Stock and capital figures drive decisions, so coming back to the tab
      // revalidates, and so does regaining the network.
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      // Two retries is enough to ride out a blip without leaving a spinner up for
      // ~7s on an endpoint that is simply down — and only for a failure retrying
      // can fix. A 400 or a 404 is the request being wrong and will be just as
      // wrong the second time, so it surfaces on the first answer.
      retry: (failureCount, error) => failureCount < 2 && isRetryableError(error),
      retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 8_000),
    },
    mutations: {
      // Writes are not retried: a POST that may have landed must not be resent
      // on the client's guess. Retrying a write is an explicit per-mutation call.
      retry: 0,
    },
  },
})

export const vueQueryOptions: VueQueryPluginOptions = { queryClient }

import { createApp, effectScope } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

/** Runs a composable the way a component's setup would: with a query client and a scope to dispose. */
export function withSetup<T>(composable: () => T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const app = createApp({})
  app.use(VueQueryPlugin, { queryClient })
  const scope = effectScope()
  const result = app.runWithContext(() => scope.run(composable)) as T
  return { result, queryClient, dispose: () => scope.stop() }
}

/** A promise the test settles by hand, to hold a request open. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

/** Lets every settled promise run its continuations. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

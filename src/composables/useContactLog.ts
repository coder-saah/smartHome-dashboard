import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { addContactLog } from '@/api/customers'
import { customerKeys } from '@/api/hooks/customers'
import { isRetryableError } from '@/api/http'
import type { ApiContactKind, ApiContactResult } from '@/types/api'
import { isRecord, sessionValue, type Validator } from '@/utils/storage'

/** A contact tapped while the write could not land. Sent with its own time. */
interface QueuedContact {
  customer_id: number
  kind: ApiContactKind
  note: string | null
  occurred_at: string
}

const KINDS: readonly ApiContactKind[] = ['call', 'whatsapp', 'visit', 'quote_sent', 'other']

const isQueue: Validator<QueuedContact[]> = (raw) => {
  if (!Array.isArray(raw)) return null
  const valid = raw.every(
    (entry) =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof entry.customer_id === 'number' &&
      KINDS.includes(entry.kind) &&
      (entry.note === null || typeof entry.note === 'string') &&
      typeof entry.occurred_at === 'string',
  )
  return valid ? (raw as QueuedContact[]) : null
}

// Unsent work, so session storage; one queue for every screen that logs.
const store = sessionValue<QueuedContact[]>('customers:contact-queue', isQueue)
const queue = ref<QueuedContact[]>(store.readOr([]))

/** Queued contacts the server later refused, kept apart so they are never read as saved. */
const refusedStore = sessionValue<QueuedContact[]>('customers:contact-refused', isQueue)
const refused = ref<QueuedContact[]>(refusedStore.readOr([]))

const isTimes: Validator<Record<string, string>> = (raw) => {
  const record = isRecord(raw)
  return record && Object.values(record).every((time) => typeof time === 'string')
    ? (record as Record<string, string>)
    : null
}

/** When each customer's newest landed contact happened. A refusal older than it is superseded. */
const landedStore = sessionValue<Record<string, string>>('customers:contact-landed', isTimes)
const landedAt = ref<Record<string, string>>(landedStore.readOr({}))
let flushing = false
let listening = false

const persist = () => store.write(queue.value)

const superseded = (entry: QueuedContact) =>
  (landedAt.value[entry.customer_id] ?? '') > entry.occurred_at

const setRefused = (next: QueuedContact[]) => {
  refused.value = next
  refusedStore.write(next)
}

/**
 * One tap logs a contact. A write that cannot reach the server is queued on the
 * device and sent when the connection comes back; a refused one throws, and a
 * queued one refused later is kept as refused.
 *
 * Lists are not invalidated here: a row logged on a server-filtered list (say
 * Dormant) would vanish under him. The list view refreshes when he changes
 * filter, search or sort.
 */
export function useContactLog() {
  const queryClient = useQueryClient()

  // A later contact supersedes her older refusals; one with a note is kept, since its words were never saved.
  const landed = (entry: QueuedContact) => {
    const customerId = entry.customer_id
    if (!superseded(entry)) {
      landedAt.value = { ...landedAt.value, [customerId]: entry.occurred_at }
      landedStore.write(landedAt.value)
    }
    const kept = refused.value.filter((old) => old.note !== null || !superseded(old))
    if (kept.length !== refused.value.length) setRefused(kept)
    refresh(customerId)
  }

  const refresh = (customerId: number) => {
    queryClient.invalidateQueries({ queryKey: customerKeys.detail(customerId) })
    queryClient.invalidateQueries({ queryKey: customerKeys.contactLogs(customerId) })
  }

  async function flush() {
    if (flushing || queue.value.length === 0) return
    flushing = true
    try {
      while (queue.value.length > 0) {
        const next = queue.value[0]
        let sent = true
        try {
          await addContactLog(next.customer_id, next)
        } catch (error) {
          if (isRetryableError(error)) return
          // Refused for good: set apart so it neither blocks the queue nor reads as saved.
          sent = false
          if (next.note !== null || !superseded(next)) setRefused([...refused.value, next])
        }
        // By identity: log() may have queued more while the write was out.
        queue.value = queue.value.filter((entry) => entry !== next)
        persist()
        if (sent) landed(next)
        else refresh(next.customer_id)
      }
    } finally {
      flushing = false
    }
  }

  if (!listening) {
    listening = true
    window.addEventListener('online', () => void flush())
  }
  void flush()

  /** Resolves to the write's answer, or `null` when it was queued. */
  async function log(
    customerId: number,
    kind: ApiContactKind,
    note: string | null = null,
  ): Promise<ApiContactResult | null> {
    const entry: QueuedContact = {
      customer_id: customerId,
      kind,
      note,
      occurred_at: new Date().toISOString(),
    }
    try {
      const result = await addContactLog(customerId, entry)
      landed(entry)
      return result
    } catch (error) {
      if (!isRetryableError(error)) throw error
      queue.value = [...queue.value, entry]
      persist()
      return null
    }
  }

  /** Customers with a contact still waiting to be sent. */
  const pending = computed(() => new Set(queue.value.map((entry) => entry.customer_id)))

  /** Customers whose newest word is a queued contact the server refused. */
  const failed = computed(
    () =>
      new Set(
        refused.value.filter((entry) => !superseded(entry)).map((entry) => entry.customer_id),
      ),
  )

  /** Every refused entry still worth showing as not saved. */
  const unsaved = computed<readonly QueuedContact[]>(() => refused.value)

  /** Her refused entries go, from screen and device: anonymising takes her words with it. */
  function forget(customerId: number) {
    const kept = refused.value.filter((entry) => entry.customer_id !== customerId)
    if (kept.length !== refused.value.length) setRefused(kept)
  }

  return { log, pending, failed, unsaved, forget }
}

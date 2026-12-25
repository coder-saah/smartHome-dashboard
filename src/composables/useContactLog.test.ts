import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, settle, withSetup } from '@/test/withSetup'
import type { ApiContactResult } from '@/types/api'

vi.mock('@/api/customers', () => ({ addContactLog: vi.fn() }))

let offline: () => Error
let refusal: () => Error
const landed = {} as ApiContactResult

// The queue lives at module level, so every test takes a fresh module and an empty session.
async function load() {
  vi.resetModules()
  const api = await import('@/api/customers')
  const { ApiRequestError } = await import('@/api/http')
  offline = () => new ApiRequestError(0, 'Could not reach the API.')
  refusal = () => new ApiRequestError(422, 'occurred_at is in the future')
  const { useContactLog } = await import('@/composables/useContactLog')
  const send = vi.mocked(api.addContactLog)
  /** Each call is one screen mounting, which also flushes the queue. */
  const mount = () => withSetup(() => useContactLog()).result
  return { send, mount }
}

const at = (time: string) => vi.setSystemTime(new Date(`2026-12-25T${time}:00Z`))

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => vi.useRealTimers())

describe('useContactLog', () => {
  it('keeps an entry queued while flush() is sending', async () => {
    const { send, mount } = await load()
    send.mockRejectedValueOnce(offline())
    const log = mount()
    await log.log(1, 'call')

    const out = deferred<ApiContactResult>()
    send.mockReturnValueOnce(out.promise)
    mount() // flushes entry 1; its write is now out
    send.mockRejectedValueOnce(offline())
    await log.log(2, 'call')

    send.mockRejectedValue(offline()) // entry 2 still cannot be sent
    out.resolve(landed)
    await settle()

    expect([...log.pending.value]).toEqual([2])
  })

  it('tracks a refusal per entry, and a landed contact clears only the refusals before it', async () => {
    const { send, mount } = await load()
    const log = mount()
    send.mockRejectedValue(offline())
    at('09:00')
    await log.log(1, 'call')
    at('09:05')
    await log.log(1, 'whatsapp')
    at('09:10')
    await log.log(1, 'visit')
    at('09:11')
    await log.log(2, 'call')

    send
      .mockRejectedValueOnce(refusal()) // 09:00
      .mockResolvedValueOnce(landed) // 09:05
      .mockRejectedValueOnce(refusal()) // 09:10
      .mockRejectedValueOnce(refusal()) // customer 2
    mount()
    await settle()

    expect(log.unsaved.value.map((entry) => [entry.customer_id, entry.kind])).toEqual([
      [1, 'visit'],
      [2, 'call'],
    ])
    expect([...log.failed.value].sort()).toEqual([1, 2])
  })

  it('does not mark her failed when an older queued entry is refused after a newer contact landed', async () => {
    const { send, mount } = await load()
    const log = mount()
    at('09:00')
    send.mockRejectedValueOnce(offline())
    await log.log(1, 'call')
    at('09:05')
    send.mockResolvedValueOnce(landed)
    await log.log(1, 'whatsapp')

    send.mockRejectedValueOnce(refusal())
    mount()
    await settle()

    expect(log.failed.value.has(1)).toBe(false)
  })

  it('never drops a refused entry with a note, even after a newer contact lands', async () => {
    const { send, mount } = await load()
    const log = mount()
    at('09:00')
    send.mockRejectedValueOnce(offline())
    await log.log(1, 'visit', 'Wants the gate camera moved')

    send.mockRejectedValueOnce(refusal())
    mount()
    await settle()

    at('09:05')
    send.mockResolvedValueOnce(landed)
    await log.log(1, 'call')

    expect(log.unsaved.value.map((entry) => entry.note)).toEqual(['Wants the gate camera moved'])
  })

  it('keeps a noted entry refused after a newer contact landed', async () => {
    const { send, mount } = await load()
    const log = mount()
    at('09:00')
    send.mockRejectedValueOnce(offline())
    await log.log(1, 'visit', 'Wants the gate camera moved')
    at('09:05')
    send.mockResolvedValueOnce(landed)
    await log.log(1, 'call')

    send.mockRejectedValueOnce(refusal())
    mount()
    await settle()

    expect(log.unsaved.value.map((entry) => entry.note)).toEqual(['Wants the gate camera moved'])
  })
})

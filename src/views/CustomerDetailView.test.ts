import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { addContactLog } from '@/api/customers'
import { ApiRequestError } from '@/api/http'
import { deferred } from '@/test/withSetup'
import type { ApiContactResult, ApiCustomer } from '@/types/api'
import CustomerDetailView from '@/views/CustomerDetailView.vue'

vi.mock('@/api/customers', () => ({
  addContactLog: vi.fn(),
  anonymiseCustomer: vi.fn(),
  archiveCustomer: vi.fn(),
  updateCustomer: vi.fn(),
}))

const customer = {
  id: 7,
  name: 'Akosua Mensah',
  phone: '+233200000000',
  status: 'quoted',
  anonymised_at: null,
  notes: null,
} as ApiCustomer

/** The record the screen reads, swapped by a test to stand for a write the server answered. */
const shown = vi.hoisted(() => ({ record: null as null | { value: unknown }, onLoad: null as unknown }))

vi.mock('@/api/hooks/customers', () => {
  const read = (data: unknown) => ({
    data: ref(data),
    isPending: ref(false),
    isError: ref(false),
    refetch: vi.fn(),
  })
  return {
    customerKeys: {
      lists: () => ['customers', 'list'],
      detail: (id: number) => ['customers', 'detail', id],
      contactLogs: (id: number) => ['customers', 'contact-logs', id],
    },
    useCustomer: () => {
      const query = read(shown.onLoad ?? customer)
      shown.record = query.data
      return query
    },
    useContactLogs: () => read([]),
    useCustomerHouses: () => read([]),
  }
})

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const send = vi.mocked(addContactLog)

function render() {
  const queryClient = new QueryClient()
  return mount(CustomerDetailView, {
    props: { customerId: customer.id },
    attachTo: document.body,
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: {
        AppLayout: { template: '<div><slot /></div>' },
        CustomerDetailIdentity: true,
        CustomerContactHistory: true,
        CustomerHouseList: true,
        CustomerRemovalBand: true,
      },
    },
  })
}

async function openAndType(note: string) {
  const view = render()
  view.findComponent({ name: 'CustomerDetailIdentity' }).vm.$emit('note')
  await flushPromises()
  await view.find('[role="dialog"] textarea').setValue(note)
  return view
}

const dialog = () => document.querySelector('[role="dialog"]')

beforeEach(() => {
  shown.onLoad = null
  sessionStorage.clear()
  send.mockReset()
  document.body.innerHTML = ''
})

describe('CustomerDetailView contact note dialog', () => {
  it('ignores dismiss while the note is saving', async () => {
    const view = await openAndType('Wants the gate camera moved')
    const out = deferred<ApiContactResult>()
    send.mockReturnValueOnce(out.promise)

    await view.find('[role="dialog"] button').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await view.find('.scrim').trigger('mousedown')
    await flushPromises()

    expect(dialog()).not.toBeNull()

    out.resolve({ customer } as ApiContactResult)
    await flushPromises()
    expect(dialog()).toBeNull()
    view.unmount()
  })

  it('keeps the text and shows the error when the note is refused', async () => {
    const view = await openAndType('Wants the gate camera moved')
    send.mockRejectedValueOnce(new ApiRequestError(422, 'note is too long'))

    await view.find('[role="dialog"] button').trigger('click')
    await flushPromises()

    expect(dialog()).not.toBeNull()
    expect((view.find('[role="dialog"] textarea').element as HTMLTextAreaElement).value).toBe('Wants the gate camera moved')
    expect(dialog()?.textContent).toContain('note is too long')
    view.unmount()
  })

  it('shows a queued note the server later refused in her history as not saved', async () => {
    const view = await openAndType('Wants the gate camera moved')
    send.mockRejectedValueOnce(new ApiRequestError(0, 'Could not reach the API.'))
    await view.find('[role="dialog"] button').trigger('click')
    await flushPromises()
    view.unmount()

    send.mockRejectedValueOnce(new ApiRequestError(422, 'occurred_at is in the future'))
    const again = render() // mounting flushes the queue
    await flushPromises()

    const history = again.findComponent({ name: 'CustomerContactHistory' })
    expect(history.props('unsaved')).toEqual([
      expect.objectContaining({ kind: 'call', note: 'Wants the gate camera moved' }),
    ])
    again.unmount()
  })

  it('drops her refused notes from the page and the device once she is anonymised', async () => {
    const view = await openAndType('Wants the gate camera moved')
    send.mockRejectedValueOnce(new ApiRequestError(0, 'Could not reach the API.'))
    await view.find('[role="dialog"] button').trigger('click')
    await flushPromises()
    view.unmount()

    send.mockRejectedValueOnce(new ApiRequestError(422, 'occurred_at is in the future'))
    const again = render()
    await flushPromises()
    const history = again.findComponent({ name: 'CustomerContactHistory' })
    expect(history.props('unsaved')).not.toEqual([])

    shown.record!.value = { ...customer, name: 'Anonymised', anonymised_at: '2026-12-25T10:00:00Z' }
    await flushPromises()

    expect(history.props('unsaved')).toEqual([])
    const stored = JSON.parse(sessionStorage.getItem('sho:customers:contact-refused') ?? '[]')
    expect(stored.filter((entry: { customer_id: number }) => entry.customer_id === customer.id)).toEqual([])
    again.unmount()
  })

  it('does not show refused notes on a record already anonymised when the page opens', async () => {
    const view = await openAndType('Wants the gate camera moved')
    send.mockRejectedValueOnce(new ApiRequestError(0, 'Could not reach the API.'))
    await view.find('[role="dialog"] button').trigger('click')
    await flushPromises()
    view.unmount()

    send.mockRejectedValueOnce(new ApiRequestError(422, 'occurred_at is in the future'))
    shown.onLoad = { ...customer, name: 'Anonymised', anonymised_at: '2026-12-25T10:00:00Z' }
    const again = render()
    await flushPromises()

    expect(again.findComponent({ name: 'CustomerContactHistory' }).props('unsaved')).toEqual([])
    const stored = JSON.parse(sessionStorage.getItem('sho:customers:contact-refused') ?? '[]')
    expect(stored.filter((entry: { customer_id: number }) => entry.customer_id === customer.id)).toEqual([])
    again.unmount()
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createRoom } from '@/api/houses'
import { ApiRequestError } from '@/api/http'
import { saveState } from '@/composables/useSaveState'
import type { ApiRoom } from '@/types/api'
import HouseRoomsView from '@/views/HouseRoomsView.vue'

vi.mock('@/api/houses', async (original) => ({
  ...(await original<typeof import('@/api/houses')>()),
  createRoom: vi.fn(),
  archiveRoom: vi.fn(),
  updateRoomName: vi.fn(),
  updateRoomSpace: vi.fn(),
}))

vi.mock('@/api/hooks/houses', async (original) => {
  const read = (data: unknown) => ({
    data: ref(data),
    isPending: ref(false),
    isError: ref(false),
    isSuccess: ref(true),
    refetch: vi.fn(),
  })
  return {
    ...(await original<typeof import('@/api/hooks/houses')>()),
    useHouse: () => read(null),
    useHouseComposition: () => read([]),
    useHouseRooms: () => read([]),
    useInstalledGroups: () => read([]),
  }
})

vi.mock('@/api/hooks/customers', () => ({ useCustomer: () => ({ data: ref(null) }) }))
vi.mock('@/composables/useMediaQuery', () => ({ useMediaQuery: () => ref(false) }))

const HOUSE = 3
const send = vi.mocked(createRoom)

function render() {
  return mount(HouseRoomsView, {
    props: { customerId: 7, houseId: HOUSE },
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]],
      stubs: {
        AppLayout: { template: '<div><slot /></div>' },
        HouseDeskHead: true,
        HouseTabBar: true,
        HouseVisitPhoneHeader: true,
        RoomsDesk: true,
        RoomsPhone: true,
      },
    },
  })
}

const desk = (view: ReturnType<typeof render>) => view.findComponent({ name: 'RoomsDesk' })

beforeEach(() => {
  sessionStorage.clear()
  send.mockReset()
})

describe('HouseRoomsView save state', () => {
  it('reports a refused room on arrival, and says saved only once a send lands', async () => {
    sessionStorage.setItem(
      `sho:house-rooms-held:${HOUSE}`,
      JSON.stringify([
        { id: -1, name: 'Kitchen', space_slug: 'kitchen', guessed: false, refusal: 'taken' },
      ]),
    )
    const view = render()
    await flushPromises()
    expect(saveState.value).toBe('failed')

    // The rename clears the refusal, but the send does not land.
    send.mockRejectedValueOnce(new ApiRequestError(0, 'offline'))
    desk(view).vm.$emit('rename', -1, 'Back kitchen')
    await flushPromises()
    expect(saveState.value).not.toBe('saved')

    send.mockResolvedValueOnce({ id: 41, name: 'Back kitchen', space_slug: 'kitchen' } as ApiRoom)
    window.dispatchEvent(new Event('online'))
    await flushPromises()
    expect(saveState.value).toBe('saved')
    view.unmount()
  })
})

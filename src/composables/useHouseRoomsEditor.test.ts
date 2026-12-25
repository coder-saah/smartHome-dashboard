import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { archiveRoom, createRoom, updateRoomName } from '@/api/houses'
import { houseKeys } from '@/api/hooks/houses'
import { ApiRequestError } from '@/api/http'
import { useHouseRoomsEditor } from '@/composables/useHouseRoomsEditor'
import { deferred, settle, withSetup } from '@/test/withSetup'
import type { ApiRoom, ApiSpaceSlug } from '@/types/api'

vi.mock('@/api/houses', async (original) => ({
  ...(await original<typeof import('@/api/houses')>()),
  createRoom: vi.fn(),
  archiveRoom: vi.fn(),
  updateRoomName: vi.fn(),
  updateRoomSpace: vi.fn(),
}))

const HOUSE = 3
const send = vi.mocked(createRoom)
const archive = vi.mocked(archiveRoom)
const rename = vi.mocked(updateRoomName)

const served = (id: number, name: string, space_slug: ApiSpaceSlug = 'kitchen') =>
  ({ id, house_id: HOUSE, name, space_slug }) as ApiRoom

/** Answers every create with the room it was sent, under a fresh id. */
let nextId = 100
const createsThem = () =>
  send.mockImplementation(async (_house, name, slug) => served(nextId++, name, slug))

const editors: (() => void)[] = []
function open() {
  const setup = withSetup(() => useHouseRoomsEditor(HOUSE))
  editors.push(setup.dispose)
  /** What the screen does whenever the rooms query's data changes. */
  const reseed = () =>
    setup.result.seed(setup.queryClient.getQueryData<ApiRoom[]>(houseKeys.rooms(HOUSE)) ?? [])
  return { ...setup.result, reseed }
}

const names = (rooms: { name: string }[]) => rooms.map((room) => room.name)

beforeEach(() => {
  sessionStorage.clear()
  send.mockReset()
  rename.mockReset()
  archive.mockReset().mockResolvedValue(served(0, 'archived'))
})

afterEach(() => {
  while (editors.length) editors.pop()!()
})

describe('useHouseRoomsEditor', () => {
  it('keeps a refused room held and says why on that room', async () => {
    send.mockRejectedValueOnce(new ApiRequestError(422, 'A room called Kitchen already exists'))
    const editor = open()
    await editor.add('Kitchen', 'kitchen', false)

    const [room] = editor.rooms.value
    expect(room.id).toBeLessThan(0)
    expect(room.refusal).toBe('A room called Kitchen already exists')
    expect(editor.refused.value).toBe(true)
  })

  it.each([0, 401, 408, 429, 500, 503])(
    'leaves a room unsent, not refused, on %i, and sends it again',
    async (status) => {
      send.mockRejectedValueOnce(new ApiRequestError(status, 'not now'))
      const editor = open()
      await editor.add('Kitchen', 'kitchen', false)

      expect(editor.rooms.value[0].refusal).toBeUndefined()
      expect(editor.refused.value).toBe(false)

      createsThem()
      window.dispatchEvent(new Event('online'))
      await settle()
      expect(editor.rooms.value[0].id).toBeGreaterThan(0)
    },
  )

  it.each([400, 403, 404, 409, 422])(
    'treats a %i as a refusal of that room and sends the rooms queued after it',
    async (status) => {
      const editor = open()
      send.mockRejectedValue(new ApiRequestError(0, 'offline'))
      await editor.add('Kitchen', 'kitchen', false)
      await editor.add('Hall', 'living_room', false)

      send.mockReset()
      send.mockRejectedValueOnce(new ApiRequestError(status, 'not this room'))
      createsThem()
      window.dispatchEvent(new Event('online'))
      await settle()

      const [kitchen, hall] = editor.rooms.value
      expect(kitchen.id).toBeLessThan(0)
      expect(kitchen.refusal).toBe('not this room')
      expect(hall.id).toBeGreaterThan(0)
      expect(editor.refused.value).toBe(true)
    },
  )

  it('does not let a refusal mark another room, and the others still save', async () => {
    const editor = open()
    send.mockRejectedValue(new ApiRequestError(0, 'offline'))
    await editor.add('Kitchen', 'kitchen', false)
    await editor.add('Hall', 'living_room', false)
    await editor.add('Porch', 'outdoor', false)

    send.mockReset()
    send
      .mockImplementationOnce(async (_house, name) => served(nextId++, name))
      .mockRejectedValueOnce(new ApiRequestError(422, 'Hall is taken'))
      .mockImplementation(async (_house, name, slug) => served(nextId++, name, slug))
    window.dispatchEvent(new Event('online'))
    await settle()

    const byName = Object.fromEntries(editor.rooms.value.map((room) => [room.name, room]))
    expect(byName.Kitchen.id).toBeGreaterThan(0)
    expect(byName.Hall.refusal).toBe('Hall is taken')
    expect(byName.Porch.id).toBeGreaterThan(0)
    expect(byName.Porch.refusal).toBeUndefined()
  })

  it('does not mark a room refused by an answer to a name it no longer has', async () => {
    const out = deferred<ApiRoom>()
    send.mockReturnValueOnce(out.promise)
    const editor = open()
    const adding = editor.add('Kitchen', 'kitchen', false)
    const heldId = editor.rooms.value[0].id

    createsThem()
    const renaming = editor.rename(heldId, 'Back kitchen')
    out.reject(new ApiRequestError(422, 'A room called Kitchen already exists'))
    await Promise.all([adding, renaming])
    await settle()

    const [room] = editor.rooms.value
    expect(room.refusal).toBeUndefined()
    expect(room.name).toBe('Back kitchen')
    expect(room.id).toBeGreaterThan(0)
    expect(send).toHaveBeenLastCalledWith(HOUSE, 'Back kitchen', 'kitchen')
  })

  it('sends a rename made while the create was out, once the room has an id', async () => {
    const out = deferred<ApiRoom>()
    send.mockReturnValueOnce(out.promise)
    rename.mockResolvedValue(served(41, 'Back kitchen'))
    const editor = open()
    const adding = editor.add('Kitchen', 'kitchen', false)
    const renaming = editor.rename(editor.rooms.value[0].id, 'Back kitchen')

    out.resolve(served(41, 'Kitchen'))
    await Promise.all([adding, renaming])
    editor.reseed()

    expect(rename).toHaveBeenCalledWith(41, 'Back kitchen')
    expect(editor.rooms.value.map((room) => [room.id, room.name])).toEqual([[41, 'Back kitchen']])
  })

  it('reports a refused room after a reload', async () => {
    send.mockRejectedValueOnce(new ApiRequestError(422, 'A room called Kitchen already exists'))
    await open().add('Kitchen', 'kitchen', false)

    send.mockReset()
    const reloaded = open()
    await settle()

    expect(reloaded.refused.value).toBe(true)
    expect(reloaded.rooms.value[0].refusal).toBe('A room called Kitchen already exists')
    expect(send).not.toHaveBeenCalled()
  })

  it('clears the refusal when the room is renamed, and sends it again', async () => {
    send.mockRejectedValueOnce(new ApiRequestError(422, 'A room called Kitchen already exists'))
    const editor = open()
    await editor.add('Kitchen', 'kitchen', false)

    createsThem()
    await editor.rename(editor.rooms.value[0].id, 'Back kitchen')

    expect(editor.rooms.value[0].refusal).toBeUndefined()
    expect(editor.rooms.value[0].id).toBeGreaterThan(0)
    expect(editor.refused.value).toBe(false)
  })

  it('does not bring back a room removed while its send was out, and undo puts back one copy', async () => {
    const out = deferred<ApiRoom>()
    send.mockReturnValueOnce(out.promise)
    const editor = open()
    const adding = editor.add('Kitchen', 'kitchen', false)
    editor.remove(editor.rooms.value[0].id)

    out.resolve(served(41, 'Kitchen'))
    await adding
    editor.reseed()
    expect(names(editor.rooms.value)).toEqual([])

    editor.undoRemove()
    editor.reseed()
    expect(editor.rooms.value.map((room) => [room.id, room.name])).toEqual([[41, 'Kitchen']])
  })

  it('archives a room removed while its send was out once undo is no longer offered', async () => {
    const out = deferred<ApiRoom>()
    send.mockReturnValueOnce(out.promise)
    const editor = open()
    const adding = editor.add('Kitchen', 'kitchen', false)
    editor.remove(editor.rooms.value[0].id)
    const next = editor.add('Hall', 'living_room', false) // takes the undo offer away

    createsThem()
    out.resolve(served(41, 'Kitchen'))
    await Promise.all([adding, next])
    await settle()
    editor.reseed()

    expect(archive).toHaveBeenCalledWith(41)
    expect(names(editor.rooms.value)).toEqual(['Hall'])
  })
})

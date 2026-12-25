import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchInstalledGroups, moveDevice } from '@/api/houses'
import { ApiRequestError } from '@/api/http'
import { useHouseInstalledEditor } from '@/composables/useHouseInstalledEditor'
import { withSetup } from '@/test/withSetup'
import type { ApiInstalledDevice, ApiInstalledGroup } from '@/types/api'
import { lineKey } from '@/types/installed'

vi.mock('@/api/houses', async (original) => ({
  ...(await original<typeof import('@/api/houses')>()),
  moveDevice: vi.fn(),
  fetchInstalledGroups: vi.fn(),
}))

const HOUSE = 3
const HALL = 1
const KITCHEN = 2
const move = vi.mocked(moveDevice)
const reread = vi.mocked(fetchInstalledGroups)

const room = (id: number) => ({ id, name: `Room ${id}`, space_slug: 'kitchen' as const, archived_at: null })

/** One line of bulbs, its rows split between rooms as given. */
function house(where: Record<number, number>): ApiInstalledGroup[] {
  const groups = new Map<number, number[]>()
  for (const [rowId, roomId] of Object.entries(where)) {
    groups.set(roomId, [...(groups.get(roomId) ?? []), Number(rowId)])
  }
  return [...groups].map(([roomId, rowIds]) => ({
    room: room(roomId),
    items: [
      {
        item_id: 9,
        item_name: 'Bulb',
        active: rowIds.length,
        faulty: 0,
        removed: 0,
        on_wall: rowIds.length,
        removed_at: null,
        rows: rowIds.map((id) => ({ id, quantity: 1, status: 'active' }) as ApiInstalledDevice),
      },
    ],
  }))
}

function editorWith(groups: ApiInstalledGroup[]) {
  const { result } = withSetup(() => useHouseInstalledEditor(HOUSE))
  result.seed(groups)
  return result
}

const offline = () => new ApiRequestError(0, 'Could not reach the API.')

beforeEach(() => {
  move.mockReset()
  reread.mockReset()
})

describe('useHouseInstalledEditor move', () => {
  it('rolls back the rows already moved when a later one is refused', async () => {
    const editor = editorWith(house({ 11: HALL, 12: HALL, 13: HALL }))
    move
      .mockResolvedValueOnce(undefined as never)
      .mockRejectedValueOnce(new ApiRequestError(422, 'room is archived'))
      .mockResolvedValue(undefined as never)
    reread.mockResolvedValue(house({ 11: HALL, 12: HALL, 13: HALL }))

    await editor.move(lineKey(HALL, 9), KITCHEN)

    expect(move.mock.calls).toEqual([
      [11, KITCHEN],
      [12, KITCHEN],
      [11, HALL],
    ])
    expect(editor.moveError.value).toContain('still in its room')
  })

  it('re-reads when the outcome is unknown, and does not claim the line stayed when part of it moved', async () => {
    const editor = editorWith(house({ 11: HALL, 12: HALL }))
    move
      .mockResolvedValueOnce(undefined as never)
      .mockRejectedValueOnce(offline()) // it reached the server after all
      .mockResolvedValue(undefined as never)
    reread.mockResolvedValue(house({ 11: HALL, 12: KITCHEN }))

    await editor.move(lineKey(HALL, 9), KITCHEN)

    expect(reread).toHaveBeenCalled()
    expect(editor.moveError.value).not.toContain('still in its room')
    expect(editor.moveError.value).toContain('Check both rooms')
  })

  it.each([0, 500, 503])(
    'says the line is still in its room on a %i only when the re-read shows it',
    async (status) => {
      const editor = editorWith(house({ 11: HALL, 12: HALL }))
      move
        .mockResolvedValueOnce(undefined as never)
        .mockRejectedValueOnce(new ApiRequestError(status, 'failed'))
        .mockResolvedValue(undefined as never)
      reread.mockResolvedValue(house({ 11: HALL, 12: HALL }))

      await editor.move(lineKey(HALL, 9), KITCHEN)

      expect(editor.moveError.value).toContain('still in its room')
    },
  )

  it('does not claim the line stayed when the re-read itself fails', async () => {
    const editor = editorWith(house({ 11: HALL }))
    move.mockRejectedValueOnce(offline())
    reread.mockRejectedValue(offline())

    await editor.move(lineKey(HALL, 9), KITCHEN)

    expect(editor.moveError.value).not.toContain('still in its room')
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useVisitNotes } from '@/composables/useVisitNotes'
import { withSetup } from '@/test/withSetup'

vi.mock('@/api/houses', async (original) => ({
  ...(await original<typeof import('@/api/houses')>()),
  updateHouse: vi.fn(),
  updateRoomSpace: vi.fn(),
}))

const HOUSE = 5
const span = { first: Date.UTC(2026, 11, 25, 13, 41), last: Date.UTC(2026, 11, 25, 13, 58) }

beforeEach(() => sessionStorage.clear())

describe('useVisitNotes', () => {
  it('reads a draft stored under the old keys as the wire names, still queued', () => {
    sessionStorage.setItem(
      `sho:house-visit:${HOUSE}`,
      JSON.stringify({
        notes: {
          directions: 'Past the blue kiosk',
          address: 'GA-123-4567',
          access: 'Gate code 4411',
          wiring: 'Old fuse board',
          internet: 'weak',
          internetNote: 'One bar in the back',
        },
        fields: [
          ['directions', span],
          ['internetNote', span],
        ],
        pin: null,
        pinSpan: null,
        rooms: [],
      }),
    )

    const { result: visit } = withSetup(() => useVisitNotes(HOUSE))

    expect({ ...visit.draft }).toEqual({
      landmark_directions: 'Past the blue kiosk',
      address_text: 'GA-123-4567',
      access_notes: 'Gate code 4411',
      wiring_notes: 'Old fuse board',
      internet_quality: 'weak',
      internet_notes: 'One bar in the back',
    })
    expect(visit.pendingNoteCount.value).toBe(2)
  })
})

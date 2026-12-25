import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import {
  createDevice,
  fetchInstalledGroups,
  markDeviceFaulty,
  markDeviceRemoved,
  moveDevice,
  setDeviceQuantity,
} from '@/api/houses'
import { houseKeys } from '@/api/hooks/houses'
import { ApiRequestError } from '@/api/http'
import type { ApiInstalledGroup, ApiInstalledLine } from '@/types/api'
import {
  installedTotals,
  largestRowOf,
  lineKey,
  lineName,
  roomIdOf,
  shownCount,
  singleRowOf,
  type CountField,
} from '@/types/installed'

/**
 * What is installed, and the whole of correcting it by hand.
 *
 * There is no save button: a count is kept as it is stepped. The screen answers
 * first and the request goes after, because a stepper gets pressed three times
 * in a row.
 *
 * **A step is a move between statuses, not an edit of a number.** The wire
 * keeps rows per status, so "one of the two bulbs is broken" is one row losing a
 * unit and another gaining one:
 *
 *   - **the whole row** → the action endpoint (`/faulty`, `/remove`), which
 *     flips its status in place and keeps its `job_id` and notes;
 *   - **part of it** → the source row's quantity down by one, and a new row of
 *     the target status, or the existing one up by one.
 *
 * ⚠️ A row can never be emptied: `quantity` is above 0 and there is no delete,
 * and no action puts a row back to `active`. `blocked` names each case the
 * stepper has to refuse.
 */

/** Where a unit comes from when one arrives at a status. */
const SOURCE: Record<CountField, CountField | null> = {
  active: null,
  faulty: 'active',
  removed: 'active',
}

interface Located {
  roomId: number | null
  line: ApiInstalledLine
}

export function useHouseInstalledEditor(houseId: number) {
  /** A step can create, shrink and flip rows at once, so the read is done again. */
  const queryClient = useQueryClient()
  const reread = () =>
    queryClient.invalidateQueries({ queryKey: houseKeys.installed(houseId) })

  /** What is on screen. Seeded by the read, and ahead of it while a write is out. */
  const rooms = ref<ApiInstalledGroup[]>([])

  /** A write was refused, as opposed to never having left the phone. */
  const refused = ref(false)

  /** Why the last move did not happen, said on screen until the next one. */
  const moveError = ref<string | null>(null)

  /** Set while a step is in flight, so two presses cannot race one line. */
  const busy = ref(new Set<string>())

  /** Items being added to a room, keyed `roomId:itemId`, until the reread lands. */
  const adding = new Set<string>()

  const isUnreachable = (error: unknown) =>
    error instanceof ApiRequestError ? error.isNetworkFailure || error.status >= 500 : true

  function seed(next: readonly ApiInstalledGroup[]) {
    rooms.value = next.map((group) => ({ ...group, items: [...group.items] }))
  }

  function find(key: string): Located | null {
    for (const group of rooms.value) {
      const roomId = roomIdOf(group)
      const line = group.items.find((candidate) => lineKey(roomId, candidate.item_id) === key)
      if (line) return { roomId, line }
    }
    return null
  }

  /** Why a step cannot be made, or null when it can. */
  function blocked(line: ApiInstalledLine, field: CountField, by: number): string | null {
    if (by > 0) {
      if (field === 'active') return null
      return line.active > 0 ? null : `There is no working ${lineName(line)} to mark ${field}.`
    }

    if (shownCount(line, field) <= 0) return null

    // ⚠️ The one operation this API does not have: emptying a row, or putting a
    // faulty or removed unit back to active. A step down takes a unit off the
    // largest row of the status, so it is blocked only when every row of that
    // status holds one unit — the status total being 1 is the usual case.
    const largest = largestRowOf(line, field)
    return largest === null || largest.quantity <= 1
      ? 'The API cannot empty a row or put one back to active, so the last one cannot be stepped down.'
      : null
  }

  const canStep = (key: string, field: CountField, by: number) => {
    const found = find(key)
    return found !== null && blocked(found.line, field, by) === null
  }

  async function step(key: string, field: CountField, by: number) {
    const found = find(key)
    if (!found || busy.value.has(key)) return
    if (blocked(found.line, field, by) !== null) return

    busy.value = new Set([...busy.value, key])
    applyLocally(key, field, by)
    try {
      await (by > 0 ? gain(found, field) : lose(found, field))
      refused.value = false
      await reread()
    } catch (error) {
      refused.value = !isUnreachable(error)
      await reread()
    } finally {
      const next = new Set(busy.value)
      next.delete(key)
      busy.value = next
    }
  }

  /** The press, on screen. Breaking a unit keeps it on the wall; removing one does not. */
  function applyLocally(key: string, field: CountField, by: number) {
    rooms.value = rooms.value.map((group) => ({
      ...group,
      items: group.items.map((line) => {
        if (lineKey(roomIdOf(group), line.item_id) !== key) return line
        const next = { ...line }
        if (field === 'active') {
          next.active += by
          next.on_wall += by
        } else {
          next[field] += by
          next.active -= by
          if (field === 'removed') next.on_wall -= by
        }
        return next
      }),
    }))
  }

  /** One of something from the catalogue, onto this room's wall. */
  async function addDevice(roomId: number | null, itemId: number): Promise<void> {
    const key = `${roomId}:${itemId}`
    if (adding.has(key)) return

    const existing = rooms.value
      .find((group) => roomIdOf(group) === roomId)
      ?.items.find((line) => line.item_id === itemId)

    if (existing) {
      await step(lineKey(roomId, itemId), 'active', 1)
      return
    }

    adding.add(key)
    try {
      await createDevice(houseId, { item_id: itemId, room_id: roomId, quantity: 1, status: 'active' })
      refused.value = false
    } catch (error) {
      refused.value = !isUnreachable(error)
    } finally {
      try {
        await reread()
      } finally {
        adding.delete(key)
      }
    }
  }

  /** A unit arrives at `field`. */
  async function gain({ roomId, line }: Located, field: CountField) {
    const from = SOURCE[field]

    if (from === null) {
      const row = largestRowOf(line, 'active')
      if (row === null) {
        await createDevice(houseId, { item_id: line.item_id, room_id: roomId, quantity: 1, status: 'active' })
      } else {
        await setDeviceQuantity(row.id, row.quantity + 1)
      }
      return
    }

    // A one-unit row moves whole, keeping its job and notes.
    const single = singleRowOf(line, from)
    if (single !== null) {
      await (field === 'faulty' ? markDeviceFaulty(single.id) : markDeviceRemoved(single.id))
      return
    }

    const sourceRow = largestRowOf(line, from)
    if (sourceRow === null) return

    await setDeviceQuantity(sourceRow.id, sourceRow.quantity - 1)

    const targetRow = largestRowOf(line, field)
    if (targetRow === null) {
      await createDevice(houseId, {
        item_id: line.item_id,
        room_id: roomId,
        quantity: 1,
        status: field === 'faulty' ? 'faulty' : 'removed',
      })
    } else {
      await setDeviceQuantity(targetRow.id, targetRow.quantity + 1)
    }
  }

  /** A unit leaves `field` — repaired, or put back on the wall. */
  async function lose({ roomId, line }: Located, field: CountField) {
    const row = largestRowOf(line, field)
    if (row === null || row.quantity <= 1) return

    await setDeviceQuantity(row.id, row.quantity - 1)
    if (field === 'active') return

    const activeRow = largestRowOf(line, 'active')
    if (activeRow === null) {
      await createDevice(houseId, { item_id: line.item_id, room_id: roomId, quantity: 1, status: 'active' })
    } else {
      await setDeviceQuantity(activeRow.id, activeRow.quantity + 1)
    }
  }

  /** The whole line, every row of it, to another room. The house total does not move. */
  async function move(key: string, toRoomId: number | null) {
    const found = find(key)
    if (!found || found.roomId === toRoomId || busy.value.has(key)) return

    busy.value = new Set([...busy.value, key])
    moveError.value = null
    const moved: number[] = []
    try {
      for (const row of found.line.rows) {
        await moveDevice(row.id, toRoomId)
        moved.push(row.id)
      }
      refused.value = false
    } catch (error) {
      const unknown = isUnreachable(error)
      refused.value = !unknown
      // One call per row, so a failure part-way would split the line: put back what went.
      let restored = true
      for (const id of moved.reverse()) {
        try {
          await moveDevice(id, found.roomId)
        } catch {
          restored = false
        }
      }
      // A network error or a 5xx may still have moved the row, so only the record can say where it is.
      const home = unknown ? await allIn(found.line, found.roomId) : restored
      const name = lineName(found.line)
      moveError.value = home
        ? `Could not move ${name}. It is still in its room.`
        : `Could not move ${name}, and part of it may now be in the other room. Check both rooms.`
    } finally {
      await reread()
      const next = new Set(busy.value)
      next.delete(key)
      busy.value = next
    }
  }

  /** Every row of the line is in `roomId` as the server holds it now. False when that cannot be read. */
  async function allIn(line: ApiInstalledLine, roomId: number | null) {
    try {
      const groups = await queryClient.fetchQuery({
        queryKey: houseKeys.installed(houseId),
        queryFn: ({ signal }) => fetchInstalledGroups(houseId, signal),
        staleTime: 0,
      })
      const there = new Set(
        groups
          .find((group) => roomIdOf(group) === roomId)
          ?.items.flatMap((candidate) => candidate.rows.map((row) => row.id)),
      )
      return line.rows.every((row) => there.has(row.id))
    } catch {
      return false
    }
  }

  const totals = computed(() => installedTotals(rooms.value))

  return { rooms, totals, refused, busy, moveError, seed, step, canStep, addDevice, move }
}

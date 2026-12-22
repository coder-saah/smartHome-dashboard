/**
 * Module 5, block C — the house's **What's installed** tab.
 *
 * The lines are `ApiInstalledLine` as served: one per item per room, counted by
 * status. What is here is display only — the words a line is read in, and which
 * of its rows a write goes to.
 */

import type { ApiInstalledDevice, ApiInstalledGroup, ApiInstalledLine, ApiRoom } from '@/types/api'
import { formatShortDate } from '@/utils/format'

/** Who put a line in the record. Dashed is the system's, solid is his. */
export type WrittenBy = 'job' | 'hand'

/** The three columns a line shows. `active` is the column of units on the wall. */
export type CountField = 'active' | 'faulty' | 'removed'

/** What the whole-house group is called where it has to be called something. */
export const WHOLE_HOUSE_ROOM = 'Whole house'

/** What a fixer needs before touching a switch, in three lines. */
export interface BeforeYouTouch {
  wiring: string
  internet: string
  access: string
}

/** `r4-i12` — the room and the item, which is what makes a line a line. */
export const lineKey = (roomId: number | null, itemId: number) =>
  `r${roomId ?? 'whole'}-i${itemId}`

export const roomIdOf = (group: ApiInstalledGroup) => group.room?.id ?? null

export const roomNameOf = (group: ApiInstalledGroup) => group.room?.name ?? WHOLE_HOUSE_ROOM

/** A catalogue item that has since been deleted still has to be called something. */
export const lineName = (line: ApiInstalledLine) => line.item_name ?? `Item #${line.item_id}`

/** The figure a column shows: the `active` column is everything on the wall. */
export const shownCount = (line: ApiInstalledLine, field: CountField) =>
  field === 'active' ? line.on_wall : line[field]

/** The first row of a status — for the words a line shows, not for writes. */
export const rowOf = (line: ApiInstalledLine, status: ApiInstalledDevice['status']) =>
  line.rows.find((row) => row.status === status) ?? null

/**
 * The row of a status a step writes to: the largest, so a unit leaving it is
 * the least likely to empty it. A line can hold several rows of one status once
 * devices have been moved or written by more than one job.
 */
export const largestRowOf = (line: ApiInstalledLine, status: ApiInstalledDevice['status']) =>
  line.rows
    .filter((row) => row.status === status)
    .reduce<ApiInstalledDevice | null>(
      (largest, row) => (largest === null || row.quantity > largest.quantity ? row : largest),
      null,
    )

/** A row of one unit, which an action endpoint can flip whole — or null. */
export const singleRowOf = (line: ApiInstalledLine, status: ApiInstalledDevice['status']) =>
  line.rows.find((row) => row.status === status && row.quantity === 1) ?? null

/** `1 of 2 faulty`. */
export const faultPill = (line: ApiInstalledLine) =>
  line.faulty > 0 ? `${line.faulty} of ${line.on_wall} faulty` : null

/** The faulty row's own words. There is no fault date on the wire. */
export const faultNote = (line: ApiInstalledLine) => rowOf(line, 'faulty')?.notes ?? null

/** `removed 14 Aug · swapped for 16A`. */
export function removedNote(line: ApiInstalledLine): string | null {
  if (line.removed === 0) return null
  const when = line.removed_at ? `removed ${formatShortDate(line.removed_at)}` : 'removed'
  const notes = rowOf(line, 'removed')?.notes
  return notes ? `${when} · ${notes}` : when
}

/** A row a job wrote carries its `job_id`; one somebody typed does not. */
export const writtenBy = (line: ApiInstalledLine): WrittenBy =>
  line.rows.some((row) => row.job_id !== null) ? 'job' : 'hand'

export function writtenOn(line: ApiInstalledLine): string {
  const row = rowOf(line, 'active') ?? rowOf(line, 'faulty') ?? line.rows[0]
  return row ? formatShortDate(row.installed_at ?? row.updated_at) : ''
}

/** A line nobody has any of any more. Hidden until asked for. */
export const isRemovedOnly = (line: ApiInstalledLine) => line.on_wall === 0 && line.removed > 0

export const roomHasFault = (group: ApiInstalledGroup) =>
  group.items.some((line) => line.faulty > 0)

export const roomOnWall = (group: ApiInstalledGroup) =>
  group.items.reduce((total, line) => total + line.on_wall, 0)

export const roomIsEmpty = (group: ApiInstalledGroup) =>
  group.items.every((line) => line.on_wall === 0)

/**
 * The house's rooms in walk order with what each holds. The endpoint leaves out
 * rooms that hold nothing, and an empty room is one the screen shows.
 */
export function installedByRoom(
  rooms: readonly Pick<ApiRoom, 'id' | 'name' | 'space_slug' | 'archived_at'>[],
  groups: readonly ApiInstalledGroup[],
): ApiInstalledGroup[] {
  const held = new Map(groups.map((group) => [roomIdOf(group), group.items]))
  const walk = rooms.map((room) => ({
    room: { id: room.id, name: room.name, space_slug: room.space_slug, archived_at: room.archived_at },
    items: held.get(room.id) ?? [],
  }))
  const wholeHouse = groups.find((group) => group.room === null)
  return wholeHouse ? [...walk, wholeHouse] : walk
}

export interface InstalledTotals {
  active: number
  faulty: number
  removed: number
}

/** The toolbar's three figures. The house has no served total. */
export function installedTotals(groups: readonly ApiInstalledGroup[]): InstalledTotals {
  const totals = { active: 0, faulty: 0, removed: 0 }
  for (const group of groups) {
    for (const line of group.items) {
      totals.active += line.on_wall
      totals.faulty += line.faulty
      totals.removed += line.removed
    }
  }
  return totals
}

/** Units on the wall — what every tab bar's `Installed · n` says. */
export const installedUnits = (groups: readonly ApiInstalledGroup[]) =>
  groups.reduce((total, group) => total + roomOnWall(group), 0)

/** `14 Aug` — when a job last wrote this record, or null when none has. */
export function lastJobDate(groups: readonly ApiInstalledGroup[]): string | null {
  const stamps = groups
    .flatMap((group) => group.items.flatMap((line) => line.rows))
    .filter((row) => row.job_id !== null)
    .map((row) => row.installed_at ?? row.updated_at)
  if (stamps.length === 0) return null
  return formatShortDate(stamps.reduce((latest, at) => (at > latest ? at : latest)))
}

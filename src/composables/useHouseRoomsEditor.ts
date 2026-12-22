import { computed, onScopeDispose, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { archiveRoom, createRooms, updateRoomName, updateRoomSpace } from '@/api/houses'
import { houseKeys } from '@/api/hooks/houses'
import { ApiRequestError } from '@/api/http'
import type { ApiRoom, ApiSpaceSlug } from '@/types/api'
import {
  nextRoomSlug,
  uniqueRoomName,
  unusedCommonNames,
  type RemovedRoom,
  type Room,
} from '@/types/houseRooms'
import {
  isFiniteNumber,
  isRecord,
  isString,
  sessionValue,
  type Validator,
} from '@/utils/storage'

/**
 * Her rooms, and everything that happens to one.
 *
 * There is no save button, so this is the whole of saving. A change goes on
 * screen first and to the API after.
 *
 *   1. **`guessed` has no column**, so it is remembered on this device.
 *   2. **Unsent rooms are kept on this device** — every one, named, with or
 *      without a type — so losing signal loses nothing he typed. The typed ones
 *      go together through `POST /houses/{id}/rooms/bulk` (all or nothing) as
 *      soon as there is a connection; an untyped one waits for its type, since
 *      the wire requires `space_slug`.
 *   3. **`DELETE` archives and nothing un-archives**, so a removal waits as long
 *      as the undo offer does.
 */

/** A room the wire has not seen yet. */
const isHeld = (room: Room) => room.id < 0

const isIdList: Validator<number[]> = (raw) => {
  if (!Array.isArray(raw)) return null
  const ids: number[] = []
  for (const entry of raw) {
    const id = isFiniteNumber(entry)
    if (id === null) return null
    ids.push(id)
  }
  return ids
}

const isHeldRooms: Validator<Room[]> = (raw) => {
  if (!Array.isArray(raw)) return null
  const rooms: Room[] = []
  for (const entry of raw) {
    const record = isRecord(entry)
    const id = record ? isFiniteNumber(record.id) : null
    const name = record ? isString(record.name) : null
    const slug = record?.space_slug
    if (record === null || id === null || id >= 0 || name === null) return null
    if (slug !== null && typeof slug !== 'string') return null
    rooms.push({
      id,
      name,
      space_slug: slug as ApiSpaceSlug | null,
      guessed: record.guessed === true,
    })
  }
  return rooms
}

export function useHouseRoomsEditor(houseId: number) {
  /** The cache is kept in step with what was written rather than re-read after it. */
  const queryClient = useQueryClient()
  const cacheKey = houseKeys.rooms(houseId)

  const patchCache = (change: (rooms: ApiRoom[]) => ApiRoom[]) =>
    queryClient.setQueryData<ApiRoom[]>(cacheKey, (cached) => change(cached ? [...cached] : []))

  const cacheUpsert = (...created: ApiRoom[]) =>
    patchCache((cached) => {
      for (const room of created) {
        const at = cached.findIndex((candidate) => candidate.id === room.id)
        if (at === -1) cached.push(room)
        else cached[at] = room
      }
      return cached
    })

  const cacheDrop = (id: number) =>
    patchCache((cached) => cached.filter((room) => room.id !== id))

  // Session storage: unfinished work does not outlive the tab it was made in.
  const guessStore = sessionValue<number[]>(`house-room-guesses:${houseId}`, isIdList)
  const guesses = ref(new Set(guessStore.readOr([])))
  const persistGuesses = () => guessStore.write([...guesses.value])

  const heldStore = sessionValue<Room[]>(`house-rooms-held:${houseId}`, isHeldRooms)

  /** What is on screen. Seeded by the read; held rooms are restored from the device. */
  const rooms = ref<Room[]>(heldStore.readOr([]))

  const persistHeld = () => heldStore.write(rooms.value.filter(isHeld))

  /** The one removal that can still be taken back. */
  const undo = ref<RemovedRoom | null>(null)

  /** A write was refused, as opposed to never having left the phone. */
  const refused = ref(false)

  const savedAt = ref<string | null>(null)

  /** Ids for rooms the server has not minted one for. Negative, so never a clash. */
  let nextHeldId = Math.min(-1, ...rooms.value.map((room) => room.id - 1))

  const CLOCK = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const isUnreachable = (error: unknown) =>
    error instanceof ApiRequestError ? error.isNetworkFailure || error.status >= 500 : true

  function landed() {
    savedAt.value = CLOCK.format(new Date())
    refused.value = false
  }

  function failed(error: unknown) {
    refused.value = !isUnreachable(error)
  }

  // --- the read ---------------------------------------------------------------

  /** The rooms as the API holds them, with the ones held here kept after them. */
  function seed(next: readonly ApiRoom[]) {
    const held = rooms.value.filter(isHeld)
    const fromRecord = next.map((room) => ({
      id: room.id,
      name: room.name,
      space_slug: room.space_slug,
      guessed: guesses.value.has(room.id),
    }))

    rooms.value = [...fromRecord, ...held]

    const live = new Set(next.map((room) => room.id))
    let dropped = false
    for (const id of [...guesses.value]) {
      if (!live.has(id)) {
        guesses.value.delete(id)
        dropped = true
      }
    }
    if (dropped) persistGuesses()
  }

  // --- sending the held rooms -------------------------------------------------

  let sending = false

  /** Every held room that has a type, in one all-or-nothing request. */
  async function flush() {
    const ready = rooms.value.filter((room) => isHeld(room) && room.space_slug !== null)
    if (sending || ready.length === 0) return

    sending = true
    let sent = false
    try {
      const created = await createRooms(
        houseId,
        ready.map((room) => ({ name: room.name, space_slug: room.space_slug as ApiSpaceSlug })),
      )
      cacheUpsert(...created)

      // He may have renamed or re-typed one while the request was out; what is
      // on screen is the later word, so only the ids are taken from the answer.
      const minted = new Map(ready.map((room, index) => [room.id, created[index]?.id]))
      rooms.value = rooms.value.map((room) => {
        const id = minted.get(room.id)
        return id === undefined ? room : { ...room, id }
      })
      for (const [heldId, id] of minted) {
        if (id !== undefined && guesses.value.delete(heldId)) guesses.value.add(id)
      }
      persistGuesses()
      persistHeld()
      landed()
      sent = true
    } catch (error) {
      // Left held on the device; the `online` event or the next add retries.
      failed(error)
    } finally {
      sending = false
    }
    // Anything typed while a successful request was out goes next.
    if (sent && rooms.value.some((room) => isHeld(room) && room.space_slug !== null)) {
      void flush()
    }
  }

  // --- adding -----------------------------------------------------------------

  /** One room, at the end of the walk. On screen and on the device before the request goes. */
  async function add(name: string, type: ApiSpaceSlug | null, guessed: boolean) {
    const wanted = name.trim()
    if (!wanted) return

    commitRemoval()

    const unique = uniqueRoomName(rooms.value, wanted)
    const heldId = nextHeldId--
    rooms.value = [...rooms.value, { id: heldId, name: unique, space_slug: type, guessed }]
    if (guessed) {
      guesses.value.add(heldId)
      persistGuesses()
    }
    persistHeld()

    await flush()
  }

  // --- changing ---------------------------------------------------------------

  async function rename(id: number, name: string) {
    const wanted = name.trim()
    const room = rooms.value.find((candidate) => candidate.id === id)
    if (!room || !wanted || wanted === room.name) return

    rooms.value = rooms.value.map((r) => (r.id === id ? { ...r, name: wanted } : r))

    // A held room has no id to PATCH. Its name goes with the create.
    if (isHeld(room)) {
      persistHeld()
      return
    }

    try {
      cacheUpsert(await updateRoomName(id, wanted))
      landed()
    } catch (error) {
      failed(error)
    }
  }

  /** A type, settled. Confirming a guess sends nothing; it only drops the guess. */
  async function setType(id: number, type: ApiSpaceSlug) {
    const room = rooms.value.find((candidate) => candidate.id === id)
    if (!room) return

    const slugChanged = room.space_slug !== type
    rooms.value = rooms.value.map((r) =>
      r.id === id ? { ...r, space_slug: type, guessed: false } : r,
    )

    if (guesses.value.delete(id)) persistGuesses()

    if (isHeld(room)) {
      persistHeld()
      await flush()
      return
    }

    if (!slugChanged) return

    try {
      cacheUpsert(await updateRoomSpace(id, type))
      landed()
    } catch (error) {
      failed(error)
    }
  }

  /** One tap on the phone: confirm a guess, advance a type, give a blank the first. */
  function cycle(id: number) {
    const room = rooms.value.find((candidate) => candidate.id === id)
    if (room) void setType(id, nextRoomSlug(room))
  }

  // --- removing ---------------------------------------------------------------

  /** Gone from the list now; the archive waits as long as the undo offer does. */
  function remove(id: number) {
    const at = rooms.value.findIndex((room) => room.id === id)
    if (at === -1) return

    commitRemoval()

    const room = rooms.value[at]
    rooms.value = rooms.value.filter((candidate) => candidate.id !== id)
    undo.value = { room, at }
  }

  function undoRemove() {
    const held = undo.value
    if (!held) return

    const next = [...rooms.value]
    next.splice(Math.min(held.at, next.length), 0, held.room)
    rooms.value = next
    undo.value = null
  }

  /** The offer has expired. Now the archive goes. */
  function commitRemoval(beacon = false) {
    const held = undo.value
    if (!held) return
    undo.value = null

    // Only ever held here, so there is nothing on the wire to archive.
    if (isHeld(held.room)) {
      persistHeld()
      return
    }

    if (guesses.value.delete(held.room.id)) persistGuesses()

    archiveRoom(held.room.id, beacon).then(() => {
      cacheDrop(held.room.id)
      landed()
    }, failed)
  }

  const onPageHide = () => commitRemoval(true)
  const onHidden = () => {
    if (document.visibilityState === 'hidden') commitRemoval(true)
  }
  const onOnline = () => void flush()

  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onHidden)

  onScopeDispose(() => {
    window.removeEventListener('pagehide', onPageHide)
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onHidden)
    commitRemoval(true)
  })

  // Rooms restored from the device go as soon as the screen is up.
  void flush()

  // --- what the screens read --------------------------------------------------

  const roomCount = computed(() => rooms.value.length)
  const commonNames = computed(() => unusedCommonNames(rooms.value))
  const untyped = computed(() => rooms.value.filter((room) => room.space_slug === null))

  const savedLabel = computed(() => (savedAt.value ? `saved · ${savedAt.value}` : null))

  /** Rooms the record does not have yet — queued on this device. */
  const heldCount = computed(() => rooms.value.filter(isHeld).length)

  return {
    rooms,
    roomCount,
    commonNames,
    untyped,
    undo,
    heldCount,
    refused,
    savedLabel,
    seed,
    add,
    rename,
    setType,
    cycle,
    remove,
    undoRemove,
  }
}

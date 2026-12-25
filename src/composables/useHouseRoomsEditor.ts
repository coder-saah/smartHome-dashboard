import { computed, onScopeDispose, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { archiveRoom, createRoom, updateRoomName, updateRoomSpace } from '@/api/houses'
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
 *      go one per request as soon as there is a connection, so a refusal belongs
 *      to the room it names; an untyped one waits for its type, since the wire
 *      requires `space_slug`. A refused room stays held, with the reason, until
 *      he renames or re-types it.
 *   3. **`DELETE` archives and nothing un-archives**, so a removal waits as long
 *      as the undo offer does.
 */

/** A room the wire has not seen yet. */
const isHeld = (room: Room) => room.id < 0

/** Worth sending again: it did not land, or the server may take it later. Any other 4xx refuses the room itself. */
const isRetryable = (error: unknown) =>
  !(error instanceof ApiRequestError) ||
  error.isNetworkFailure ||
  [401, 408, 429].includes(error.status) ||
  error.status >= 500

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
      refusal: isString(record.refusal) ?? undefined,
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

  /** The one removal that can still be taken back. */
  const undo = ref<RemovedRoom | null>(null)

  // Session storage: unfinished work does not outlive the tab it was made in.
  const guessStore = sessionValue<number[]>(`house-room-guesses:${houseId}`, isIdList)
  const guesses = ref(new Set(guessStore.readOr([])))
  const persistGuesses = () => guessStore.write([...guesses.value])

  const heldStore = sessionValue<Room[]>(`house-rooms-held:${houseId}`, isHeldRooms)

  /** What is on screen. Seeded by the read; held rooms, and why any was refused, are restored from the device. */
  const rooms = ref<Room[]>(heldStore.readOr([]))

  const persistHeld = () => heldStore.write(rooms.value.filter(isHeld))

  /** A rename, re-type or removal of a served room was refused. */
  const writeRefused = ref(false)

  /** A write was refused, as opposed to never having left the phone. */
  const refused = computed(
    () => writeRefused.value || rooms.value.some((room) => room.refusal !== undefined),
  )

  /** When a write last landed, in epoch millis. */
  const savedAt = ref<number | null>(null)

  /** Ids for rooms the server has not minted one for. Negative, so never a clash. */
  let nextHeldId = Math.min(-1, ...rooms.value.map((room) => room.id - 1))

  const CLOCK = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  function landed() {
    savedAt.value = Date.now()
    writeRefused.value = false
  }

  function failed(error: unknown) {
    writeRefused.value = !isRetryable(error)
  }

  // --- the read ---------------------------------------------------------------

  /** The rooms as the API holds them, with the ones held here kept after them. */
  function seed(next: readonly ApiRoom[]) {
    const held = rooms.value.filter(isHeld)
    // The room on offer to undo is off the screen until undo puts it back, whatever the record says.
    const offered = undo.value?.room.id
    const fromRecord = next.filter((room) => room.id !== offered).map((room) => ({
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

  const sendable = (room: Room) =>
    isHeld(room) && room.space_slug !== null && room.refusal === undefined

  /** The held room the server answered with an id. Screen, guesses, undo and cache move to it. */
  function adopt(heldId: number, created: ApiRoom) {
    if (guesses.value.delete(heldId)) guesses.value.add(created.id)
    const room = rooms.value.find((candidate) => candidate.id === heldId)

    if (room) {
      rooms.value = rooms.value.map((r) => (r.id === heldId ? { ...r, id: created.id } : r))
      // Renamed or re-typed while the request was out: the screen holds the later word, so it follows.
      cacheUpsert({ ...created, name: room.name, space_slug: room.space_slug ?? created.space_slug })
      if (room.name !== created.name) updateRoomName(created.id, room.name).then(cacheUpsert, failed)
      if (room.space_slug && room.space_slug !== created.space_slug) {
        updateRoomSpace(created.id, room.space_slug).then(cacheUpsert, failed)
      }
    } else if (undo.value?.room.id === heldId) {
      // Removed while the request was out but still on offer: undo puts back the created room.
      undo.value = { ...undo.value, room: { ...undo.value.room, id: created.id } }
      cacheUpsert(created)
    } else {
      // Removed while the request was out and no longer on offer: it must not come back.
      guesses.value.delete(created.id)
      archiveRoom(created.id).then(() => cacheDrop(created.id), failed)
    }
    persistGuesses()
    persistHeld()
  }

  /** The server refused the room as it was sent. One edited since is not what it refused. */
  function refuse(heldId: number, sent: { name: string; space_slug: ApiSpaceSlug }, why: string) {
    const mark = (room: Room) =>
      room.id === heldId && room.name === sent.name && room.space_slug === sent.space_slug
        ? { ...room, refusal: why }
        : room
    rooms.value = rooms.value.map(mark)
    if (undo.value) undo.value = { ...undo.value, room: mark(undo.value.room) }
    persistHeld()
  }

  /** Every typed, unrefused held room, one request each, so a refusal holds back no other room. */
  async function flush() {
    if (sending) return
    sending = true
    try {
      for (let room = rooms.value.find(sendable); room; room = rooms.value.find(sendable)) {
        const body = { name: room.name, space_slug: room.space_slug as ApiSpaceSlug }
        try {
          adopt(room.id, await createRoom(houseId, body.name, body.space_slug))
          landed()
        } catch (error) {
          failed(error)
          // Left held on the device; the `online` event, the next add or the next edit sends it.
          if (isRetryable(error)) return
          refuse(room.id, body, (error as Error).message)
        }
      }
    } finally {
      sending = false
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

    // A new name is a new request, so whatever was refused about the old one no longer stands.
    rooms.value = rooms.value.map((r) => (r.id === id ? { ...r, name: wanted, refusal: undefined } : r))

    // A held room has no id to PATCH. Its name goes with the create.
    if (isHeld(room)) {
      persistHeld()
      await flush()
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
      r.id !== id
        ? r
        : { ...r, space_slug: type, guessed: false, refusal: slugChanged ? undefined : r.refusal },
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

  const savedLabel = computed(() =>
    savedAt.value ? `saved · ${CLOCK.format(savedAt.value)}` : null,
  )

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
    savedAt,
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

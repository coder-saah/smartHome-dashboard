import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { fetchComposition, fetchHouse, fetchInstalledGroups, fetchRooms } from '@/api/houses'

/**
 * Three reads, three fates — the rule this project applies to every screen that
 * needs more than one thing.
 *
 * The Visit notes screen can lose its rooms and still be the screen he types
 * into; it can lose the installed count and still show the tab. What it may not
 * do is make a man standing in someone's compound wait for a count before he
 * can write down how to get back there. So they are three queries rather than
 * one, and the fields are never behind the rooms.
 */
export const houseKeys = {
  all: ['houses'] as const,
  detail: (id: number) => [...houseKeys.all, 'detail', id] as const,
  rooms: (id: number) => [...houseKeys.all, 'rooms', id] as const,
  installed: (id: number) => [...houseKeys.all, 'installed', id] as const,
  composition: (id: number) => [...houseKeys.all, 'composition', id] as const,
}

/** Counts by room kind, as the house reports them (CUS-16). */
export function useHouseComposition(id: MaybeRefOrGetter<number>) {
  const houseId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => houseKeys.composition(houseId.value)),
    queryFn: ({ signal }) => fetchComposition(houseId.value, signal),
  })
}

/**
 * One house. Idle until there is an id — a caller reading the id off a quote
 * passes `0` while that quote is still loading, and `GET /houses/0` is a
 * request that cannot succeed.
 */
export function useHouse(id: MaybeRefOrGetter<number>) {
  const houseId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => houseKeys.detail(houseId.value)),
    queryFn: ({ signal }) => fetchHouse(houseId.value, signal),
    enabled: computed(() => houseId.value > 0),
  })
}

/** The rooms in `sort_order`, archived ones left out. */
export function useHouseRooms(id: MaybeRefOrGetter<number>) {
  const houseId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => houseKeys.rooms(houseId.value)),
    queryFn: ({ signal }) => fetchRooms(houseId.value, signal),
  })
}

/**
 * Every installed row of the house, grouped by room, whatever its status.
 *
 * One query behind both the Installed tab and the count in every tab bar: the
 * count is a sum of these lines, and asking twice would let the tab and the
 * screen under it disagree. Empty rooms are filled in from the rooms list — see
 * `installedByRoom`.
 */
export function useInstalledGroups(id: MaybeRefOrGetter<number>) {
  const houseId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => houseKeys.installed(houseId.value)),
    queryFn: ({ signal }) => fetchInstalledGroups(houseId.value, signal),
  })
}

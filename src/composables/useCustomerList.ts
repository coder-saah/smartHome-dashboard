import {
  computed,
  onBeforeUnmount,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue'
import type { ApiCustomer } from '@/types/api'
import {
  DEFAULT_FILTER,
  PHONE_ORDER_LABEL,
  isCustomerFilterKey,
  phoneDigits,
  type CustomerFilterDef,
  type CustomerFilterKey,
  type CustomerSort,
  type CustomerSortColumn,
  type LoggedContact,
} from '@/types/customers'
import { isString, sessionValue } from '@/utils/storage'

const SEARCH_DEBOUNCE_MS = 150

/** The filter he last worked in, for the tab's lifetime. */
const storedFilter = sessionValue<CustomerFilterKey>('customers:filter', isCustomerFilterKey)

/**
 * And what he was searching for. Opening a customer and coming back by the
 * breadcrumb has to land him on the list he left, which is the filter *and* the
 * query — a half-typed name he has to type again is the same list as far as he
 * is concerned, but not as far as the screen is.
 */
const storedQuery = sessionValue<string>('customers:query', isString)

/** `14:02` — the stamp beside the ✓. */
/**
 * How the footer says the active ordering. The handoff names the two a filter
 * opens in; the reversed forms are invented, since a header that reverses has
 * to be able to say so.
 */
const SORT_PHRASE: Record<CustomerSortColumn, Record<'asc' | 'desc', string>> = {
  quiet: { desc: 'longest quiet first', asc: 'shortest quiet first' },
  name: { asc: 'by name', desc: 'by name, reversed' },
}

/**
 * Search, filter, sort and the per-row log state. It owns no requests: the view
 * fetches the active filter's rows from the server, in the server's order, and
 * everyone for search.
 *
 * It decides nothing about a customer — only which rows are on screen, in what
 * order, and what has been logged since he opened the list.
 */
export function useCustomerList(
  rowsSource: MaybeRefOrGetter<ApiCustomer[]>,
  everyoneSource: MaybeRefOrGetter<ApiCustomer[]>,
  filtersSource: MaybeRefOrGetter<CustomerFilterDef[]>,
  options: { initialFilter?: CustomerFilterKey } = {},
) {
  const rows = computed(() => toValue(rowsSource))
  const everyone = computed(() => toValue(everyoneSource))
  const filters = computed(() => toValue(filtersSource))

  // Restored together, and already debounced: the list he left is on screen on
  // the first paint, not 150ms into it.
  const restoredQuery = storedQuery.readOr('')
  const query = ref(restoredQuery)
  const debouncedQuery = ref(restoredQuery)
  const filter = ref<CustomerFilterKey>(
    storedFilter.readOr(options.initialFilter ?? DEFAULT_FILTER),
  )

  let debounceTimer: ReturnType<typeof setTimeout> | undefined
  onBeforeUnmount(() => clearTimeout(debounceTimer))

  watch(query, (value) => {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => (debouncedQuery.value = value), SEARCH_DEBOUNCE_MS)
  })

  // The settled query, not every keystroke: the half-word in flight is not yet
  // the list he is working.
  watch(debouncedQuery, (value) => storedQuery.write(value))

  watch(filter, (value) => storedFilter.write(value))

  // --- search ---------------------------------------------------------------

  const needle = computed(() => debouncedQuery.value.trim().toLowerCase())
  const searching = computed(() => needle.value !== '')

  const needleDigits = computed(() => phoneDigits(needle.value))

  const matchesQuery = (row: ApiCustomer) => {
    if (!searching.value) return true
    if (row.name.toLowerCase().includes(needle.value)) return true
    // Spaces are how a number is written, not part of it: digits against digits.
    return needleDigits.value !== '' && phoneDigits(row.phone ?? '').includes(needleDigits.value)
  }

  // --- filter and sort ------------------------------------------------------

  const activeFilter = computed(
    () => filters.value.find((def) => def.key === filter.value) ?? null,
  )

  /**
   * A query reaches everyone. A filter that hides the person he is looking for
   * is a bug, so while there is a query the filter is held but not applied —
   * and the chips render inactive to say so.
   */
  const matchedRows = computed(() =>
    searching.value ? everyone.value.filter(matchesQuery) : rows.value,
  )

  const sort = ref<CustomerSort>({ column: 'quiet', direction: 'desc' })

  const sortIsDefault = computed(() => {
    const def = activeFilter.value?.defaultSort
    // Everyone comes most-recent-first for the phone; the desk re-sorts it by name.
    if (!def || filter.value === 'everyone') return false
    return def.column === sort.value.column && def.direction === sort.value.direction
  })

  // A filter opens in the ordering it is worked in. Set when the filter changes
  // and when the defs land, so a click on a header holds.
  watch(
    [activeFilter, () => filter.value],
    ([def]) => {
      if (def) sort.value = { ...def.defaultSort }
    },
    { immediate: true },
  )

  const compareName = (a: ApiCustomer, b: ApiCustomer, direction: 'asc' | 'desc') =>
    direction === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)

  /** Never contacted is the longest silence there is. */
  const quiet = (row: ApiCustomer) => row.days_since_last_contact ?? Infinity

  const sortedRows = computed(() => {
    const { column, direction } = sort.value
    // The filter's own ordering is the server's; only a header click re-sorts.
    if (!searching.value && sortIsDefault.value) return matchedRows.value
    // A copy: sorting `rows` in place would reorder the query cache's array.
    return [...matchedRows.value].sort((a, b) => {
      if (column === 'quiet') {
        const gap = direction === 'asc' ? quiet(a) - quiet(b) : quiet(b) - quiet(a)
        // A fixed tie-break, so the list does not shuffle between renders.
        return (Number.isNaN(gap) ? 0 : gap) || compareName(a, b, 'asc')
      }
      return compareName(a, b, direction)
    })
  })

  // --- the order he is clicking down ---------------------------------------

  /**
   * The order on screen when the first contact of this pass was logged. A log
   * changes the sort key — `52 d` becomes `today` — and a row that moves takes
   * the next click with it, so the order is pinned until he changes filter,
   * search or sort himself.
   */
  const frozenOrder = ref<number[] | null>(null)

  watch([filter, debouncedQuery, sort], () => (frozenOrder.value = null))

  const visibleRows = computed(() => {
    const frozen = frozenOrder.value
    if (!frozen) return sortedRows.value

    const rank = new Map(frozen.map((id, index) => [id, index]))
    // A row the frozen pass never saw sorts after the pinned ones, not away.
    return [...sortedRows.value].sort(
      (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
    )
  })

  /** D2's list: the same search and filter, in the order the server gave. */
  const phoneRows = computed(() => matchedRows.value)

  // --- logging --------------------------------------------------------------

  const logged = ref(new Map<number, LoggedContact>())

  const loggedFor = (id: number) => logged.value.get(id) ?? null
  const loggedTodayCount = computed(() => logged.value.size)

  /**
   * The entry is already written when this runs — the dialog makes the request
   * and this is the row catching up with it.
   *
   * The order is pinned first: a log changes the sort key, `52 d` becoming
   * `today`, and a row that moves takes the next click with it. It stays pinned
   * until he changes filter, search or sort himself.
   */
  function recordContact(id: number, entry: LoggedContact) {
    if (frozenOrder.value === null) {
      frozenOrder.value = visibleRows.value.map((visible) => visible.id)
    }
    logged.value = new Map(logged.value).set(id, entry)
  }

  // --- the strings the footer says -----------------------------------------

  const sortPhrase = computed(() => SORT_PHRASE[sort.value.column][sort.value.direction])

  const footerSummary = computed(() => {
    if (searching.value) {
      return `${visibleRows.value.length} of ${everyone.value.length} match · searching everyone`
    }

    const label = activeFilter.value?.label ?? ''
    const base = `${visibleRows.value.length} ${label} · ${sortPhrase.value}`
    return loggedTodayCount.value > 0
      ? `${base} · ${loggedTodayCount.value} logged today`
      : base
  })

  /** D2's footer. */
  const phoneFooter = computed(
    () => `${phoneRows.value.length} of ${everyone.value.length} · tap to open her page`,
  )

  const phoneSectionLabel = computed(() =>
    searching.value ? 'Matches · everyone' : PHONE_ORDER_LABEL[filter.value],
  )

  // --- filter and sort controls --------------------------------------------

  /** Picking a filter is choosing a list to work, so it drops the search. */
  function selectFilter(key: CustomerFilterKey) {
    query.value = ''
    debouncedQuery.value = ''
    clearTimeout(debounceTimer)
    filter.value = key
  }

  function toggleSort(column: CustomerSortColumn) {
    if (sort.value.column === column) {
      sort.value = {
        column,
        direction: sort.value.direction === 'asc' ? 'desc' : 'asc',
      }
      return
    }
    // A new column opens in the direction it is read in.
    sort.value = { column, direction: column === 'name' ? 'asc' : 'desc' }
  }

  return {
    query,
    debouncedQuery,
    searching,
    filter,
    activeFilter,
    selectFilter,
    sort,
    toggleSort,
    visibleRows,
    phoneRows,
    logged,
    loggedFor,
    loggedTodayCount,
    recordContact,
    footerSummary,
    phoneFooter,
    phoneSectionLabel,
    totalCount: computed(() => everyone.value.length),
  }
}

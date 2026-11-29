import type { ApiGroup, ApiItem, ApiSummary } from '@/types/api'
import { apiGet } from './http'

/**
 * The catalogue's reads, returned as they arrive — screens bind to the wire
 * shapes in `@/types/api` directly.
 *
 * Search and most filters are deliberately not query params yet. `GET /items` is
 * unpaginated, so the list is fetched once and worked over in memory — that is
 * what lets a keystroke re-filter without a round trip and lets a row explain
 * which keyword matched. The one exception is the restock filter, read as
 * `?low_stock=true&sort=stock` so its rows are exactly what the summary's
 * `items_needing_restock` counts.
 */

/** The sorts `GET /items` does server-side. Ascending only. */
export type CatalogueItemSort = 'name' | 'stock' | 'margin'

export interface CatalogueItemsQuery {
  /** `?q=` — substring across name and keywords. */
  search?: string
  groupId?: number
  needsAttention?: boolean
  lowStock?: boolean
  discontinued?: boolean
  readyToArchive?: boolean
  sort?: CatalogueItemSort
  archived?: boolean
}

export interface CatalogueGroupsQuery {
  archived?: boolean
}

/** `GET /items`. No argument: active items in id order. Unset keys are not sent. */
export function fetchItems(query: CatalogueItemsQuery = {}, signal?: AbortSignal) {
  return apiGet<ApiItem[]>(
    '/items',
    {
      q: query.search,
      group_id: query.groupId,
      needs_attention: query.needsAttention,
      low_stock: query.lowStock,
      discontinued: query.discontinued,
      ready_to_archive: query.readyToArchive,
      sort: query.sort,
      archived: query.archived,
    },
    signal,
  )
}

/** `GET /groups` — every active group, already in `sort_order`. */
export function fetchGroups(query: CatalogueGroupsQuery = {}, signal?: AbortSignal) {
  return apiGet<ApiGroup[]>('/groups', { archived: query.archived }, signal)
}

/** `GET /summary`. */
export function fetchSummary(signal?: AbortSignal) {
  return apiGet<ApiSummary>('/summary', undefined, signal)
}

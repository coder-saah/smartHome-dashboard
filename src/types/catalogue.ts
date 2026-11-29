/**
 * The catalogue list's own UI state. Rows, groups and figures are the wire
 * shapes in `@/types/api`, bound as they arrive.
 */

export type SortColumn = 'name' | 'group' | 'stock' | 'landed' | 'sell' | 'margin' | 'lead'
export type SortDirection = 'asc' | 'desc'

/** A group slug, or `all`. Slugs rather than ids because a `<select>` yields strings. */
export type GroupFilter = string
export const ALL_GROUPS = 'all'

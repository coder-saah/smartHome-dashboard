import type { ItemUnitOption } from '@/types/item'

/**
 * A fixed vocabulary the item screen offers. Not mock data — `unit` is a free
 * string on the item, so this is the app's own list rather than a stand-in for
 * one the backend will serve.
 */

export const ITEM_UNITS: ItemUnitOption[] = [
  { value: 'piece', label: 'piece' },
  { value: 'metre', label: 'metre' },
  { value: 'roll', label: 'roll' },
]

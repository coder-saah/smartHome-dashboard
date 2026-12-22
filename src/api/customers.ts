import type {
  ApiContactKind,
  ApiContactLogEntry,
  ApiContactResult,
  ApiCustomer,
  ApiCustomerCreate,
  ApiCustomerSource,
  ApiCustomerUpdate,
  ApiDormancySettings,
  ApiHouse,
  ApiHouseCreate,
} from '@/types/api'
import { parseGps, type HouseDraft } from '@/types/house'
import type { CustomerDraft, CustomerEditDraft } from '@/types/customers'
import { apiGet, apiSend } from './http'

/** `GET /customers`, with the filter's own query — status and sort are the server's. */
export const fetchCustomers = (query: Record<string, string>, signal?: AbortSignal) =>
  apiGet<ApiCustomer[]>('/customers', query, signal)

/** `GET /customers/{id}`. */
export const fetchCustomer = (id: number, signal?: AbortSignal) =>
  apiGet<ApiCustomer>(`/customers/${id}`, undefined, signal)

/** `GET /customers/{id}/contact-logs` — most recent first, as served. */
export const fetchContactLogs = (id: number, signal?: AbortSignal) =>
  apiGet<ApiContactLogEntry[]>(`/customers/${id}/contact-logs`, undefined, signal)

/** `GET /customers/{id}/houses`. Archived houses are left out by default. */
export const fetchHouses = (id: number, signal?: AbortSignal) =>
  apiGet<ApiHouse[]>(`/customers/${id}/houses`, undefined, signal)

/** `GET /houses?internet_quality=weak,none` — every house with poor or no internet. */
export const fetchPoorInternetHouses = (signal?: AbortSignal) =>
  apiGet<ApiHouse[]>('/houses', { internet_quality: 'weak,none' }, signal)

/**
 * `POST /customers/{id}/houses`. Blanks go as `null`; the GPS pair only when both
 * halves parsed.
 */
export async function createHouse(
  customerId: number,
  draft: HouseDraft,
): Promise<{ id: number }> {
  const text = (value: string) => value.trim() || null
  const gps = parseGps(draft.gps)

  const body: ApiHouseCreate = {
    label: text(draft.label),
    address_text: text(draft.addressText),
    landmark_directions: text(draft.landmarkDirections),
    gps_lat: gps === null || gps === 'invalid' ? null : gps.lat,
    gps_lng: gps === null || gps === 'invalid' ? null : gps.lng,
    access_notes: text(draft.accessNotes),
    wiring_notes: text(draft.wiringNotes),
    internet_quality: draft.internetQuality,
    internet_notes: text(draft.internetNotes),
    notes: text(draft.notes),
  }

  const created = await apiSend<ApiHouse>('POST', `/customers/${customerId}/houses`, body)
  return { id: created.id }
}

/** `GET /settings/dormancy`. */
export const fetchDormancySettings = (signal?: AbortSignal) =>
  apiGet<ApiDormancySettings>('/settings/dormancy', undefined, signal)

/** `PATCH /settings/dormancy`. */
export const updateDormancySettings = (days: number) =>
  apiSend<ApiDormancySettings>('PATCH', '/settings/dormancy', { dormant_after_days: days })

/**
 * `POST /customers/{id}/contact-logs`. `occurred_at` is the moment of the tap, so
 * a contact queued offline keeps the time it happened.
 */
export const addContactLog = (
  customerId: number,
  entry: { kind: ApiContactKind; note: string | null; occurred_at: string },
) => apiSend<ApiContactResult>('POST', `/customers/${customerId}/contact-logs`, entry)

/** `PATCH /customers/{id}` — only the fields passed are sent; an emptied one goes as `null`. */
export async function updateCustomer(
  id: number,
  fields: Partial<CustomerEditDraft>,
): Promise<ApiCustomer> {
  const body: ApiCustomerUpdate = {}
  if (fields.name !== undefined) body.name = fields.name.trim()
  if (fields.phone !== undefined) body.phone = fields.phone.trim() || null
  if (fields.email !== undefined) body.email = fields.email.trim() || null
  if (fields.notes !== undefined) body.notes = fields.notes.trim() || null

  return apiSend<ApiCustomer>('PATCH', `/customers/${id}`, body)
}

/** `POST /customers/{id}/anonymise` — answers with the placeholder name and `anonymised_at`. */
export const anonymiseCustomer = (id: number) =>
  apiSend<ApiCustomer>('POST', `/customers/${id}/anonymise`)

/** `DELETE /customers/{id}` — archives: stamps `archived_at`, erases nothing. */
export const archiveCustomer = (id: number) => apiSend<ApiCustomer>('DELETE', `/customers/${id}`)

/** `POST /customers`. What she asked about goes to `notes`; how she heard to `source`. */
export async function createCustomer(draft: CustomerDraft): Promise<{ id: number }> {
  const text = (value: string) => value.trim() || null
  const body: ApiCustomerCreate = {
    name: draft.name.trim(),
    phone: text(draft.phone),
    alt_phone: text(draft.alt_phone),
    email: text(draft.email),
    source: text(draft.source),
    status: 'enquiry',
    notes: text(draft.asked),
  }
  const created = await apiSend<ApiCustomer>('POST', '/customers', body)
  return { id: created.id }
}

/** `GET /customers/sources` — most-used first; starts empty. */
export const fetchSources = (signal?: AbortSignal) =>
  apiGet<ApiCustomerSource[]>('/customers/sources', undefined, signal)

/** `POST /customers/sources/merge` — answers with the list as it now stands. */
export const mergeSources = (from: string, to: string) =>
  apiSend<ApiCustomerSource[]>('POST', '/customers/sources/merge', { from, to })

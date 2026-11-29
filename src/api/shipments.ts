import type {
  ApiShipment,
  ApiShipmentCreate,
  ApiShipmentDetail,
  ApiShipmentLine,
  ApiShipmentPreview,
  ApiShipmentLineUpdate,
  ApiShipmentLineWrite,
  ApiShipmentUpdate,
} from '@/types/api'
import { apiGet, apiSend } from './http'

/**
 * The shipment endpoints, raw. The mapping to what a screen renders lives in
 * `@/utils/mapper/shipmentMapper`; the order the builder calls these in — create,
 * then costs, then lines — lives in `@/composables/useShipmentBuilder`, because
 * it is a flow rather than a request.
 */

/** `GET /shipments` — headers only, newest first is the backend's own order. */
export const fetchShipments = (signal?: AbortSignal) =>
  apiGet<ApiShipment[]>('/shipments', undefined, signal)

/** `GET /shipments/{id}` — the header with its lines and its named costs. */
export const fetchShipment = (id: number, signal?: AbortSignal) =>
  apiGet<ApiShipmentDetail>(`/shipments/${id}`, undefined, signal)

/** `GET /shipments/{id}/preview` — what the freight would do to each item. */
export const fetchShipmentPreview = (id: number, signal?: AbortSignal) =>
  apiGet<ApiShipmentPreview>(`/shipments/${id}/preview`, undefined, signal)

export const createShipment = (body: ApiShipmentCreate) =>
  apiSend<ApiShipmentDetail>('POST', '/shipments', body)

/** `PATCH /shipments/{id}`. Passing `cost_lines` replaces the set wholesale. */
export const updateShipment = (id: number, body: ApiShipmentUpdate) =>
  apiSend<ApiShipmentDetail>('PATCH', `/shipments/${id}`, body)

/**
 * `POST /shipments/{id}/lines`. The body is an array even for one line, and an
 * empty one is a 400 — so a caller with nothing to add sends nothing. The batch
 * is a single insert: all of them land or none do, and the created lines come
 * back in the order they were sent.
 */
export const addShipmentLines = (id: number, body: ApiShipmentLineWrite[]) =>
  apiSend<ApiShipmentLine[]>('POST', `/shipments/${id}/lines`, body)

export const updateShipmentLine = (id: number, lineId: number, body: ApiShipmentLineUpdate) =>
  apiSend<ApiShipmentLine>('PATCH', `/shipments/${id}/lines/${lineId}`, body)

export const removeShipmentLine = (id: number, lineId: number) =>
  apiSend<ApiShipmentLine>('DELETE', `/shipments/${id}/lines/${lineId}`)

/** `POST /shipments/{id}/receive` — moves stock and costs, by the user's own hand. */
export const receiveShipment = (id: number) =>
  apiSend<ApiShipmentDetail>('POST', `/shipments/${id}/receive`)

/**
 * `POST /shipments/{id}/un-receive` — back to a draft. Reversing movements are
 * appended, never deleted; a shipment that is already a draft answers 409.
 */
export const unreceiveShipment = (id: number) =>
  apiSend<ApiShipmentDetail>('POST', `/shipments/${id}/un-receive`)

import type {
  ApiShipment,
  ApiShipmentCreate,
  ApiShipmentDetail,
  ApiShipmentPreview,
  ApiShipmentPreviewRequest,
  ApiShipmentUpdate,
} from '@/types/api'
import { apiGet, apiSend } from './http'

/**
 * The shipment endpoints, raw. The mapping to what a screen renders lives in
 * `@/utils/mapper/shipmentMapper`; when the builder saves lives in
 * `@/composables/useShipmentBuilder`.
 */

/** `GET /shipments` — headers only, newest first is the backend's own order. */
export const fetchShipments = (signal?: AbortSignal) =>
  apiGet<ApiShipment[]>('/shipments', undefined, signal)

/** `GET /shipments/{id}` — the header with its lines and its named costs. */
export const fetchShipment = (id: number, signal?: AbortSignal) =>
  apiGet<ApiShipmentDetail>(`/shipments/${id}`, undefined, signal)

/**
 * `POST /shipments/{id}/preview` — what the freight would do to each item. A
 * POST only to carry the unsaved split; it writes nothing.
 */
export const fetchShipmentPreview = (
  id: number,
  request?: ApiShipmentPreviewRequest,
  signal?: AbortSignal,
) => apiSend<ApiShipmentPreview>('POST', `/shipments/${id}/preview`, request, signal)

export const createShipment = (body: ApiShipmentCreate) =>
  apiSend<ApiShipmentDetail>('POST', '/shipments', body)

/** `PATCH /shipments/{id}`. Passing `cost_lines` or `lines` replaces that set wholesale. */
export const updateShipment = (id: number, body: ApiShipmentUpdate) =>
  apiSend<ApiShipmentDetail>('PATCH', `/shipments/${id}`, body)

/** `POST /shipments/{id}/receive` — moves stock and costs, by the user's own hand. */
export const receiveShipment = (id: number) =>
  apiSend<ApiShipmentDetail>('POST', `/shipments/${id}/receive`)

/**
 * `POST /shipments/{id}/un-receive` — back to a draft. Reversing movements are
 * appended, never deleted; a shipment that is already a draft answers 409.
 */
export const unreceiveShipment = (id: number) =>
  apiSend<ApiShipmentDetail>('POST', `/shipments/${id}/un-receive`)

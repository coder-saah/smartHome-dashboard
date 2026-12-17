import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  fetchShipment,
  fetchShipmentPreview,
  fetchShipments,
  receiveShipment,
  unreceiveShipment,
} from '@/api/shipments'
import { catalogueKeys } from '@/api/hooks/catalogue'
import { itemKeys } from '@/api/hooks/item'
import type { ApiShipmentPreviewRequest } from '@/types/api'

export const shipmentKeys = {
  all: ['shipments'] as const,
  list: () => [...shipmentKeys.all, 'list'] as const,
  detail: (id: number) => [...shipmentKeys.all, 'detail', id] as const,
  /** Without a request, the saved figures; the id alone is also the prefix of every what-if. */
  preview: (id: number, request?: ApiShipmentPreviewRequest) =>
    request
      ? ([...shipmentKeys.all, 'preview', id, request] as const)
      : ([...shipmentKeys.all, 'preview', id] as const),
}

/** `GET /shipments`. Each header carries its own Product and Misc totals. */
export function useShipments() {
  return useQuery({
    queryKey: shipmentKeys.list(),
    queryFn: ({ signal }) => fetchShipments(signal),
  })
}


export function useShipment(id: MaybeRefOrGetter<number | null>) {
  const shipmentId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => shipmentKeys.detail(shipmentId.value ?? 0)),
    queryFn: ({ signal }) => fetchShipment(shipmentId.value as number, signal),
    enabled: computed(() => shipmentId.value !== null),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  })
}

/**
 * `POST /shipments/{id}/preview`. With no request the allocation is worked out
 * from what is *saved*, so this is deliberately not cached long: the builder
 * writes, then the preview asks what those lines now cost. With a request it is
 * the split he has not saved, worked out by the same rule receive uses — the
 * browser never does that arithmetic itself.
 *
 * Each request is its own entry, so flipping between bases asks once each. While
 * a new answer is on its way the last one stays on screen rather than blanking,
 * but only for the same shipment.
 */
export function useShipmentPreview(
  id: MaybeRefOrGetter<number | null>,
  request?: MaybeRefOrGetter<ApiShipmentPreviewRequest | undefined>,
) {
  const shipmentId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => shipmentKeys.preview(shipmentId.value ?? 0, toValue(request))),
    queryFn: ({ signal }) =>
      fetchShipmentPreview(shipmentId.value as number, toValue(request), signal),
    enabled: computed(() => shipmentId.value !== null),
    // What is saved is asked again on every look. A what-if is a pure function
    // of what is saved and the request, so it holds until a write to the
    // shipment invalidates `shipmentKeys.all` — flipping back to a basis already
    // asked about costs nothing.
    staleTime: (query) => (query.queryKey.length > 3 ? Infinity : 0),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === shipmentId.value ? previous : undefined,
  })
}

/** Marked stale, not refetched: each screen reloads what it shows when it mounts. */
const STALE_ONLY = { refetchType: 'none' } as const

/**
 * `POST /shipments/{id}/receive`. Stock and landed costs move on the server, so
 * every shipment, catalogue and item entry is out of date — but the screen that
 * receives is about to leave, so nothing is refetched here. Refetching would
 * reload the preview, items and groups for a screen that is unmounting, and hold
 * the navigation until they answered.
 */
export function useReceiveShipment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => receiveShipment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shipmentKeys.all, ...STALE_ONLY })
      queryClient.invalidateQueries({ queryKey: catalogueKeys.all, ...STALE_ONLY })
      queryClient.invalidateQueries({ queryKey: itemKeys.all, ...STALE_ONLY })
    },
  })
}

/**
 * `POST /shipments/{id}/un-receive`. Back to a draft; the server appends reversing
 * movements, so stock and landed cost move again. The screen stays on the
 * preview, so what it shows refetches now: the preview itself, and the catalogue
 * items its rows read landed cost and price from. Groups did not change, and the
 * item pages are not on screen, so those are only marked.
 */
export function useUnreceiveShipment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => unreceiveShipment(id),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: catalogueKeys.all, ...STALE_ONLY })
      queryClient.invalidateQueries({ queryKey: itemKeys.all, ...STALE_ONLY })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: shipmentKeys.all }),
        queryClient.invalidateQueries({ queryKey: catalogueKeys.items() }),
      ])
    },
  })
}

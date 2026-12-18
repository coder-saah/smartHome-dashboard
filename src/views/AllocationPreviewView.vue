<script setup lang="ts">
import { catalogueKeys, useCatalogueGroups, useCatalogueItems } from '@/api/hooks/catalogue'
import {
  shipmentKeys,
  useReceiveShipment,
  useShipmentPreview,
  useUnreceiveShipment,
} from '@/api/hooks/shipments'
import { updateItem } from '@/api/item'
import { updateShipment } from '@/api/shipments'
import { SBanner } from '@/components/atoms'
import AllocationActionBar from '@/components/shipment/AllocationActionBar.vue'
import AllocationOverridePanel from '@/components/shipment/AllocationOverridePanel.vue'
import AllocationPreviewHeader from '@/components/shipment/AllocationPreviewHeader.vue'
import AllocationPreviewTable from '@/components/shipment/AllocationPreviewTable.vue'
import AllocationReadout from '@/components/shipment/AllocationReadout.vue'
import ReceiveDialog from '@/components/shipment/ReceiveDialog.vue'
import UnreceiveDialog from '@/components/shipment/UnreceiveDialog.vue'
import {
  MOVED_ENOUGH_THRESHOLD_PERCENT,
  PREVIEW_COPY,
} from '@/data/shipmentCopy'
import type { ApiAllocationMethod, ApiShipmentPreviewRequest } from '@/types/api'
import { allocationFacts, readoutChips, receiveConsequences } from '@/utils/allocationFacts'
import { toPreviewRow, toShipmentMeta } from '@/utils/mapper/shipmentMapper'
import { downloadCsv, shipmentCostSheet, toCsv } from '@/utils/shipmentExport'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ shipmentId: number }>()

const router = useRouter()
const queryClient = useQueryClient()

/**
 * The record, for what is *saved*: the preview asked about nothing. A what-if
 * answers with the method it was asked about, so the header (state, ref, the
 * saved basis) reads this one. Not `useShipment`: that entry is the builder's,
 * fetched once and dropped when the builder leaves, so a screen reading it would
 * be left holding a copy no save can reach — and would call a saved split
 * unsaved. This one is already loaded, and a saved split refetches it.
 */
const savedQuery = useShipmentPreview(() => props.shipmentId)

/**
 * The unsaved split the preview is asked about; undefined is "what is saved".
 * Set by the watch below rather than computed, because whether a hand-made
 * split adds up is read from the rows, and the rows are the preview's answer.
 */
const previewRequest = ref<ApiShipmentPreviewRequest | undefined>(undefined)

const previewQuery = useShipmentPreview(() => props.shipmentId, previewRequest)
const itemsQuery = useCatalogueItems()
const groupsQuery = useCatalogueGroups()

const groups = computed(() => groupsQuery.data.value ?? [])
const items = computed(() => itemsQuery.data.value ?? [])

const shipment = computed(() => {
  const detail = savedQuery.data.value
  return detail
    ? toShipmentMeta(detail)
    : {
        id: props.shipmentId,
        ref: '',
        state: 'draft' as const,
        receivedAt: null,
        basis: 'by_value' as ApiAllocationMethod,
      }
})
const readOnly = computed(() => shipment.value.state === 'received')

/** Both totals are the shipment's own, summed by the API. */
const sharedTotal = computed(() => previewQuery.data.value?.shared_cost_total_pesewas ?? 0)
const productTotal = computed(() => previewQuery.data.value?.product_value_total_pesewas ?? 0)

/**
 * The table. Every allocated figure is the API's; what it costs to sell comes
 * from the item's group, which is why a row without one has no price to show.
 *
 * The split he is typing is laid over it here, and only here: the draft holds
 * the rows he has spoken for, so this is the one place that knows a row carries
 * his figure if he has given one and the server's if he has not. Everything
 * downstream reads `manualPesewas` without knowing there was a choice.
 */
const rows = computed(() =>
  (previewQuery.data.value?.lines ?? []).map((line) => {
    const item = items.value.find((candidate) => candidate.id === line.item_id)
    const group = groups.value.find((candidate) => candidate.id === item?.group?.id)
    const row = toPreviewRow(line, item, group, sharedTotal.value)
    const typed = allocation.value.sharedValue?.find((entry) => entry.rowId === line.id)
    return typed ? { ...row, manualPesewas: typed.value } : row
  }),
)

const units = computed(() => rows.value.reduce((sum, row) => sum + row.qty, 0))
const lineCount = computed(() => rows.value.length)

const confirming = ref(false)

/**
 * Everything on this screen that is his and not yet the record's: the basis he
 * chose, and the lines he has typed a figure into. None of it is written until
 * he saves; the preview is asked what it would do, and a typed figure is only
 * asked about once he leaves the cell, so the table never re-costs under his caret.
 */
const allocation = ref<{
  basis: ApiAllocationMethod
  sharedValue?: { rowId: number; value: number }[]
}>({ basis: shipment.value.basis, sharedValue: undefined })

// Until he has touched it, the basis is whatever the shipment says.
watch(() => shipment.value.basis, (saved) => { allocation.value.basis = saved })

function setBasis(next: ApiAllocationMethod) {
  if (next === allocation.value.basis) return
  allocation.value.basis = next
}

const manual = computed(() => allocation.value.basis === 'manual')

const assignedPesewas = computed(() =>
  rows.value.reduce((sum, row) => sum + (row.manualPesewas ?? 0), 0),
)

const dirty = computed(
  () => allocation.value.sharedValue !== undefined || allocation.value.basis !== shipment.value.basis,
)

const balanced = computed(() => assignedPesewas.value === sharedTotal.value)

/** A hand-made split has to come to the whole shared cost before it can be sent. */
const saveBlocked = computed(() => manual.value && !balanced.value)

/** The figures on screen are for a split that is not the record's yet. */
const unsaved = computed(() => dirty.value && !readOnly.value)

/**
 * Ask the server what the unsaved split does — the same rule receive uses, so
 * the preview and the received figures cannot disagree. A hand-made split that
 * does not add up is not asked about: the server would refuse it, and the last
 * figures stay up while the override panel says what is missing.
 */
watch(
  [unsaved, () => allocation.value.basis, () => allocation.value.sharedValue, saveBlocked],
  () => {
    if (!unsaved.value) {
      previewRequest.value = undefined
      return
    }
    if (saveBlocked.value) return
    previewRequest.value = {
      allocation_method: allocation.value.basis,
      ...(manual.value && allocation.value.sharedValue
        ? {
            line_allocations: allocation.value.sharedValue.map((entry) => ({
              line_id: entry.rowId,
              manual_allocation_pesewas: entry.value,
            })),
          }
        : {}),
    }
  },
  { deep: true, immediate: true },
)

/** The method and the hand-made split go up as one save that lands whole. */
const draftMutation = useMutation({
  mutationFn: () =>
    updateShipment(props.shipmentId, {
      allocation_method: allocation.value.basis,
      ...(manual.value
        ? {
            line_allocations: (allocation.value.sharedValue ?? []).map((entry) => ({
              line_id: entry.rowId,
              manual_allocation_pesewas: entry.value,
            })),
          }
        : {}),
    }),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: shipmentKeys.all })
    // Saved is no longer his alone, so the draft goes back to being untouched.
    allocation.value.sharedValue = undefined
  },
})

function saveDraft() {
  if (saveBlocked.value) return
  draftMutation.mutate()
}

/** A group he picked is not here: that was written to the item when he picked it. */
function discardChanges() {
  allocation.value.sharedValue = undefined
  allocation.value.basis = shipment.value.basis
}

/** Only a save that left and did not land. A split that does not add up never leaves. */
const saveFailure = computed(() => {
  const error = draftMutation.error.value
  return error instanceof Error ? error.message : null
})

/** One entry per row: retyping a figure replaces what that row already carries. */
const setManual = (rowId: number, pesewas: number) => {
  if (!allocation.value.sharedValue) allocation.value.sharedValue = []
  const existing = allocation.value.sharedValue.find((entry) => entry.rowId === rowId)
  if (existing) existing.value = pesewas
  else allocation.value.sharedValue.push({ rowId, value: pesewas })
}

/**
 * What receiving will do, counted once from the rows and said twice: as chips
 * under the read-out, and as the dialog's list when he goes to commit. Under a
 * hand-made split it also carries what does not add up yet.
 */
const facts = computed(() =>
  allocationFacts(
    rows.value,
    manual.value
      ? { sharedPesewas: sharedTotal.value, assignedPesewas: assignedPesewas.value }
      : undefined,
  ),
)
const chips = computed(() => readoutChips(facts.value))
const consequences = computed(() => receiveConsequences(facts.value, units.value, lineCount.value))

/**
 * Picking the group in the row that blocks is what unblocks it: the group is
 * where the markup comes from, and the markup is the price. It is written to the
 * item, because that is where a group lives — the shipment only points at it.
 */
const assignGroupMutation = useMutation({
  mutationFn: ({ itemId, groupId }: { itemId: number; groupId: number }) =>
    updateItem(itemId, { group_id: groupId }),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: catalogueKeys.items() })
    await queryClient.invalidateQueries({ queryKey: shipmentKeys.preview(props.shipmentId) })
  },
})

function assignGroup(rowId: number, slug: string) {
  const group = groups.value.find((candidate) => candidate.slug === slug)
  const row = rows.value.find((candidate) => candidate.id === rowId)
  if (!group || !row) return
  assignGroupMutation.mutate({ itemId: row.itemId, groupId: group.id })
}

/**
 * The figures on screen as a sheet: an unsaved split he is trying is what he
 * gets, since that is what he is looking at.
 */
function downloadSheet() {
  const preview = previewQuery.data.value
  if (!preview) return
  const name = (itemId: number) =>
    items.value.find((candidate) => candidate.id === itemId)?.name ?? `Item ${itemId}`
  downloadCsv(`${shipment.value.ref || 'shipment'} costs.csv`, toCsv(shipmentCostSheet(preview, name)))
}

const backToLines = () =>
  router.push({ name: 'shipment-builder', params: { id: props.shipmentId } })

const toList = () => router.push({ name: 'shipments' })

/** Escape on the preview is `Back to lines` — the same exit, by keyboard. */
function onKeydown(event: KeyboardEvent) {
  // The dialog above has its own Escape, and it answers first.
  if (event.key !== 'Escape' || confirming.value || undoOpen.value) return
  if (readOnly.value) toList()
  else backToLines()
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

/** Stock and costs move here, on the server; then he lands on the list. */
const receiveMutation = useReceiveShipment()

function receive() {
  confirming.value = false
  receiveMutation.mutate(props.shipmentId, { onSuccess: toList })
}

const undoOpen = ref(false)

/**
 * Back to a draft. He stays here: the preview refetches as a draft, which is
 * where he would go next anyway.
 */
const unreceiveMutation = useUnreceiveShipment()

function unreceive() {
  unreceiveMutation.mutate(props.shipmentId, {
    onSuccess: () => {
      undoOpen.value = false
    },
  })
}

function openUndo() {
  unreceiveMutation.reset()
  undoOpen.value = true
}

/** A refusal (409) is said in the dialog, where the press was. */
const undoFailure = computed(() => {
  const error = unreceiveMutation.error.value
  return error instanceof Error ? error.message : ''
})
</script>

<template>
  <main class="page">
    <!-- C2 — laptop 1440. A full-width surface that opens over the lines, not a
         centred dialog; the heavier shadow is what says it is a layer above. -->
    <div class="frame">
      <AllocationPreviewHeader
        :shipment-ref="shipment.ref"
        :basis="allocation.basis"
        :shared-pesewas="sharedTotal"
        :product-pesewas="productTotal"
        :read-only="readOnly"
        :unsaved="unsaved"
        @update:basis="setBasis"
      />

      <SBanner v-if="saveFailure" variant="error" label="error" title="That didn't save.">
        {{ saveFailure }}
      </SBanner>

      <!-- A received shipment's split is history: figures, not fields. -->
      <AllocationPreviewTable
        :rows="rows"
        :moved-threshold="MOVED_ENOUGH_THRESHOLD_PERCENT"
        :groups="groups"
        :manual="manual && !readOnly"
        :read-only="readOnly"
        :unsaved="unsaved"
        @assign-group="assignGroup"
        @set-manual="setManual"
      />

      <div class="band">
        <AllocationReadout :sentence="PREVIEW_COPY.sentence" :chips="chips" />
        <AllocationOverridePanel
          :manual="manual"
          :shared-pesewas="sharedTotal"
          :assigned-pesewas="assignedPesewas"
          :read-only="readOnly"
        />
      </div>

      <AllocationActionBar
        :unit-count="units"
        :dirty="dirty"
        :save-blocked="saveBlocked"
        :saving="draftMutation.isPending.value"
        :read-only="readOnly"
        :received-at="shipment.receivedAt"
        @back="backToLines"
        @draft="saveDraft"
        @discard="discardChanges"
        @receive="confirming = true"
        @unreceive="openUndo"
        @close="toList"
        @download="downloadSheet"
      />
    </div>

    <ReceiveDialog
      v-if="confirming"
      :shipment-ref="shipment.ref"
      :consequences="consequences"
      @receive="receive"
      @dismiss="confirming = false"
    />

    <UnreceiveDialog
      v-if="undoOpen"
      :shipment-ref="shipment.ref"
      :undoing="unreceiveMutation.isPending.value"
      :write-error="undoFailure"
      @unreceive="unreceive"
      @dismiss="undoOpen = false"
    />
  </main>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--color-bg);
}

.frame {
  width: 100%;
  min-height: 100vh;
  min-width: 1100px;
  background: var(--color-bg);
  overflow: visible;
  line-height: normal;
}

.band {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  border-bottom: 1px solid var(--color-line);
}
</style>

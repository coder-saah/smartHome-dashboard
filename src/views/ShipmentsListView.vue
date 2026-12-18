<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { fetchItems } from '@/api/catalogue'
import { useShipments } from '@/api/hooks/shipments'
import { fetchShipmentPreview } from '@/api/shipments'
import { SBanner, SButton, SCheckbox, SText } from '@/components/atoms'
import AppLayout from '@/components/app/AppLayout.vue'
import ShipmentsTableRow from '@/components/shipment/ShipmentsTableRow.vue'
import type { ShipmentListRow } from '@/types/shipment'
import { toShipmentListRow } from '@/utils/mapper/shipmentMapper'
import { downloadCsv, shipmentCostSheet, toCsv, type ShipmentSheetEntry } from '@/utils/shipmentExport'

const router = useRouter()

const shipmentsQuery = useShipments()

const rows = computed<ShipmentListRow[]>(() =>
  (shipmentsQuery.data.value ?? []).map(toShipmentListRow),
)

const COLUMNS = [
  { label: 'Ref', numeric: false },
  { label: 'Supplier', numeric: false },
  { label: 'Ordered at', numeric: false },
  { label: 'Product Cost', numeric: true },
  { label: 'Misc Cost', numeric: true },
  { label: 'State', numeric: true },
]

/** A draft opens where it is still being entered; a received one opens read-only. */
function open(row: ShipmentListRow) {
  const name = row.state === 'draft' ? 'shipment-builder' : 'shipment-preview'
  router.push({ name, params: { id: row.id } })
}

/** A blank form, at a route that says so. It is numbered when it is saved. */
const newShipment = () => router.push({ name: 'shipment-new' })

const picked = ref<number[]>([])

const allPicked = computed(() => rows.value.length > 0 && picked.value.length === rows.value.length)

function pick(id: number, on: boolean) {
  picked.value = on ? [...picked.value, id] : picked.value.filter((other) => other !== id)
}

function pickAll(on: boolean) {
  picked.value = on ? rows.value.map((row) => row.id) : []
}

const downloading = ref(false)
const leftOut = ref<string[]>([])
const downloadError = ref<string | null>(null)

async function downloadPicked() {
  const chosen = rows.value.filter((row) => picked.value.includes(row.id))
  downloading.value = true
  leftOut.value = []
  downloadError.value = null
  try {
    const [items, ...previews] = await Promise.all([
      fetchItems({ archived: true }), // old shipments can carry archived items
      ...chosen.map((row) => fetchShipmentPreview(row.id).catch(() => null)),
    ])
    const entries: ShipmentSheetEntry[] = []
    chosen.forEach((row, index) => {
      const preview = previews[index]
      if (preview) entries.push({ ref: row.ref, preview })
      else leftOut.value.push(row.ref)
    })
    if (!entries.length) return

    const byId = new Map(items.map((item) => [item.id, item]))
    const filename = entries.length === 1 ? `${entries[0].ref} costs.csv` : `shipments costs.csv`
    downloadCsv(filename, toCsv(shipmentCostSheet(entries, (itemId) => byId.get(itemId))))
  } catch (error) {
    downloadError.value = error instanceof Error ? error.message : String(error)
  } finally {
    downloading.value = false
  }
}
</script>

<template>
  <!-- C3 — drawn at 1100, on the app's 1440 frame -->
  <AppLayout>
    <div class="header">
      <SText type="frame-title" as="h1">Shipments</SText>
      <div class="actions">
        <SButton
          v-if="picked.length"
          variant="secondary"
          size="md"
          :loading="downloading"
          @click="downloadPicked"
        >
          Download CSV ({{ picked.length }})
        </SButton>
        <SButton size="md" @click="newShipment">New shipment</SButton>
      </div>
    </div>

    <SBanner v-if="downloadError" variant="error" label="error" title="Couldn't download.">
      {{ downloadError }}
    </SBanner>

    <SBanner v-if="leftOut.length" variant="error" label="left out" title="Some shipments are not in the file.">
      {{ leftOut.join(', ') }} could not be costed — a shipment needs lines with units before it has figures.
    </SBanner>

    <SBanner
      v-if="shipmentsQuery.isError.value"
      variant="error"
      label="error"
      title="Couldn't load shipments."
    >
      {{ (shipmentsQuery.error.value as Error)?.message }}
    </SBanner>

    <div role="table" aria-label="Shipments">
      <div class="head" role="row">
        <span role="columnheader">
          <SCheckbox :model-value="allPicked" @update:model-value="pickAll" />
        </span>
        <SText
          v-for="column in COLUMNS"
          :key="column.label"
          type="column-header"
          color="micro"
          role="columnheader"
          :class="{ num: column.numeric }"
        >
          {{ column.label }}
        </SText>
      </div>

      <ShipmentsTableRow
        v-for="row in rows"
        :key="row.id"
        :row="row"
        :selected="picked.includes(row.id)"
        @open="open(row)"
        @update:selected="pick(row.id, $event)"
      />

      <div v-if="!rows.length" class="empty">
        <SText type="cell" color="fg-2-soft">
          {{ shipmentsQuery.isPending.value ? 'Loading shipments…' : 'No shipments yet.' }}
        </SText>
      </div>
    </div>
  </AppLayout>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-line);
}

.actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.head {
  display: grid;
  grid-template-columns: 20px 0.8fr 1.6fr 0.8fr 1fr 1fr 1.2fr;
  gap: 14px;
  padding: 10px 20px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.num {
  text-align: right;
}

.empty {
  padding: 20px;
}
</style>

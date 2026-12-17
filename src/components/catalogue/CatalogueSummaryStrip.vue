<script setup lang="ts">
import { computed } from 'vue'
import { SButton, SText } from '@/components/atoms'
import type { ApiSummary } from '@/types/api'
import { formatCount, formatCurrency, formatShortDate } from '@/utils/format'

/** Undefined until `GET /summary` lands: the figures show as loading until then. */
const props = defineProps<{ summary: ApiSummary | undefined }>()

defineEmits<{ logShipment: [] }>()

/** `longest_restock_lead_days` is null when nothing is low, or none of it has a lead time. */
const restockCaption = computed(() => {
  if (!props.summary) return ''
  const { items_needing_restock: count, longest_restock_lead_days: lead } = props.summary
  if (count === 0) return 'nothing below its reorder level'
  if (lead === null) return 'no lead times recorded'
  return `longest lead time ${lead} days`
})

/** `next_draft_eta` is null when no draft has a quoted date or a lead time to go on. */
const draftCaption = computed(() => {
  if (!props.summary) return ''
  const { draft_shipment_count: count, next_draft_eta: eta } = props.summary
  if (count === 0) return 'No draft shipments'
  const noun = count === 1 ? 'draft shipment' : 'draft shipments'
  if (eta === null) return `${count} ${noun} · no arrival date`
  const verb = count === 1 ? 'arriving' : 'next arrives'
  return `${count} ${noun} · ${verb} ${formatShortDate(eta)}`
})
</script>

<template>
  <div class="strip" :aria-busy="!summary">
    <div class="cell">
      <SText type="micro" color="micro">Capital in stock</SText>
      <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
      <SText v-else type="figure">{{ formatCurrency(summary.capital_in_stock_pesewas) }}</SText>
      <SText type="caption">
        at landed cost<template v-if="summary">
          · {{ formatCount(summary.units_in_stock) }} units</template
        >
      </SText>
    </div>

    <div class="cell">
      <SText type="micro" color="micro">Worth if it all sells</SText>
      <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
      <SText v-else type="figure">{{ formatCurrency(summary.retail_value_pesewas) }}</SText>
      <SText type="caption">at current selling prices</SText>
    </div>

    <div class="cell">
      <SText type="micro" color="micro">Needs restocking</SText>
      <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
      <SText v-else type="figure" color="risk">{{ summary.items_needing_restock }} items</SText>
      <SText v-if="summary" type="caption">{{ restockCaption }}</SText>
    </div>

    <div class="cell cell--action">
      <SButton size="md" @click="$emit('logShipment')">Log a shipment</SButton>
      <SText v-if="summary" type="caption">{{ draftCaption }}</SText>
    </div>
  </div>
</template>

<style scoped>
/* The 1px gap is the divider. */
.strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  background: var(--color-line);
  border-bottom: 1px solid var(--color-line);
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--color-bg);
}

.cell--action {
  gap: 8px;
  padding: 16px 20px;
  background: var(--color-surface);
  justify-content: center;
}

/* Skeleton at the real figure height — a block, no shimmer. */
.figure-skeleton {
  height: 31px;
  width: 60%;
  background: var(--color-surface);
  border-radius: var(--radius-flag);
}

/* Below ~1100px the strip drops to two columns and the action cell keeps its
   own row. */
@media (max-width: 1100px) {
  .strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cell:nth-child(3),
  .cell--action {
    grid-column: 1 / -1;
  }

  .cell--action {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 16px;
  }
}
</style>

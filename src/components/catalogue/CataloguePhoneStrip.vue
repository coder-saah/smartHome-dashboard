<script setup lang="ts">
import { computed } from 'vue'
import { SText } from '@/components/atoms'
import type { ApiSummary } from '@/types/api'
import { formatCount, formatMoneyWhole } from '@/utils/format'

/**
 * The phone's three figures, under the search field (CAT-17, CAT-19). It scrolls
 * away with the list. The restock count is the way into the restock filter: it
 * is the same toggle as the Low stock chip.
 */
const props = defineProps<{
  /** Undefined until `GET /summary` lands: the figures show as skeletons until then. */
  summary: ApiSummary | undefined
  /** `GET /summary` failed. The strip gives way to one line; the list still renders. */
  error?: boolean
  restockOnly: boolean
}>()

defineEmits<{ toggleRestock: [] }>()

/** Nothing to list, so nothing to tap — unless the filter is on and needs undoing. */
const restockDisabled = computed(
  () => !props.summary || (props.summary.items_needing_restock === 0 && !props.restockOnly),
)
</script>

<template>
  <SText v-if="error" type="caption" color="risk" class="error">Couldn't load totals</SText>

  <template v-else>
    <div class="strip" :aria-busy="!summary">
      <div class="cell">
        <SText type="micro" color="micro">Capital</SText>
        <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
        <SText v-else type="list-figure">
          {{ formatMoneyWhole(summary.capital_in_stock_pesewas) }}
        </SText>
      </div>

      <div class="cell">
        <SText type="micro" color="micro">Retail</SText>
        <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
        <SText v-else type="list-figure">
          {{ formatMoneyWhole(summary.retail_value_pesewas) }}
        </SText>
      </div>

      <button
        type="button"
        class="cell cell--restock"
        :class="{ 'cell--on': restockOnly }"
        :aria-pressed="restockOnly"
        :disabled="restockDisabled"
        @click="$emit('toggleRestock')"
      >
        <SText type="micro" color="micro">Restock</SText>
        <div v-if="!summary" class="figure-skeleton" aria-hidden="true" />
        <SText v-else type="list-figure" color="risk">
          {{ formatCount(summary.items_needing_restock) }} items<template v-if="!restockOnly">
            ›</template
          >
        </SText>
      </button>
    </div>

    <div class="unit">
      <SText type="hint">GH₵ · capital at landed cost · retail at selling price</SText>
    </div>
  </template>
</template>

<style scoped>
.strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  padding: 12px 16px;
}

.cell + .cell {
  border-left: 1px solid var(--color-line);
}

/* A real button that reads as a cell: no box of its own, the strip is the box. */
.cell--restock {
  min-height: var(--hit-min);
  border-top: none;
  border-right: none;
  border-bottom: none;
  background: transparent;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.cell--restock:hover:not([disabled]) {
  background: var(--color-row-hover-risk);
}

.cell--restock:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

.cell--restock[disabled] {
  cursor: not-allowed;
}

/* On: the risk row tint, and a 2px risk rule along the bottom. */
.cell--on {
  background: var(--color-row-risk-tint);
  box-shadow: inset 0 -2px 0 var(--color-risk);
}

/* Skeleton at the figure's height — a block, no shimmer. */
.figure-skeleton {
  height: 20px;
  width: 60%;
  background: var(--color-line);
  border-radius: var(--radius-flag);
}

.unit {
  padding: 4px 16px;
  border-bottom: 1px solid var(--color-divider);
}

.error {
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-line);
}
</style>

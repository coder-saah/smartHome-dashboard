<script setup lang="ts">
import { SBadge, SCheckbox, SText } from '@/components/atoms';
import type { ApiAllocationMethod } from '@/types/api';
import type { ShipmentListRow } from '@/types/shipment';
import { formatMoney, formatShortDate } from '@/utils/format';
import { computed } from 'vue';

const props = defineProps<{ row: ShipmentListRow; selected?: boolean }>()

defineEmits<{ open: []; 'update:selected': [value: boolean] }>()

const draft = computed(() => props.row.state === 'draft')

/**
 * The chip is the only place state is expressed — dashed for a draft, solid for
 * one that has landed, and it says what it means in words rather than colour.
 */
/** By value is the default and says nothing; the other two are worth a word. */
const BASIS_NOTE: Partial<Record<ApiAllocationMethod, string>> = {
  per_unit: 'split per unit',
  manual: 'split overridden',
}

const stateLabel = computed(() => {
  const date = props.row.stateDate
  if (draft.value) return date ? `draft · arrives ${formatShortDate(date)}` : 'draft · no date yet'
  const received = date ? `received ${formatShortDate(date)}` : 'received'
  const note = BASIS_NOTE[props.row.basis]
  return note ? `${received} · ${note}` : received
})
</script>

<template>
  <div
    class="row"
    :class="{ 'row--draft': draft }"
    role="row"
    tabindex="0"
    @click="$emit('open')"
    @keydown.enter.prevent="$emit('open')"
    @keydown.space.prevent="$emit('open')"
  >
    <span class="cell" role="cell" @click.stop @keydown.stop>
      <SCheckbox
        :model-value="selected"
        :aria-label="`Pick ${row.ref}`"
        @update:model-value="$emit('update:selected', $event)"
      />
    </span>
    <SText type="ref" role="cell">{{ row.ref }}</SText>
    <SText type="cell" role="cell">{{ row.supplier }}</SText>
    <!-- A dash for a shipment he has not said when he ordered. -->
    <SText type="cell" role="cell">
      {{ row.orderedAt === null ? '—' : formatShortDate(row.orderedAt) }}
    </SText>
    <SText type="money" color="fg-2" class="num" role="cell">{{ formatMoney(row.productPesewas) }}</SText>
    <SText type="money" color="fg-2" class="num" role="cell">{{ formatMoney(row.sharedPesewas) }}</SText>
    <span class="cell cell--state" role="cell">
      <SBadge :variant="draft ? 'draft' : 'received'" size="state">{{ stateLabel }}</SBadge>
    </span>
  </div>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 20px 0.8fr 1.6fr 0.8fr 1fr 1fr 1.2fr;
  gap: 14px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--color-divider);
  align-items: center;
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.row:last-child {
  border-bottom: none;
}

.row:hover {
  background: var(--color-surface);
}

.row:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

/* The one still open. It keeps its tint on hover and darkens a touch. */
.row--draft {
  background: var(--color-row-action-tint);
}

.row--draft:hover {
  background: var(--color-row-hover-action);
}

.cell--state {
  display: flex;
  justify-content: flex-end;
  min-width: 0;
}

.num {
  text-align: right;
}
</style>

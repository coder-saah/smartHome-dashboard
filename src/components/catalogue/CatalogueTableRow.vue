<script setup lang="ts">
import { computed } from 'vue'
import { SBadge, SText } from '@/components/atoms'
import type { ApiItem } from '@/types/api'
import { formatDelta } from '@/types/item'
import { formatLead, formatMarginBps, formatMoney, splitOnMatch } from '@/utils/format'

const props = defineProps<{
  item: ApiItem
  query: string
}>()

defineEmits<{ open: [] }>()

/**
 * Stock urgency is the server's `stock_status`. Below zero is not tinted: it is
 * sold ahead of a shipment, and its badge says so quietly.
 */
const urgent = computed(
  () => props.item.stock_status === 'low' || props.item.stock_status === 'out',
)
const nameParts = computed(() => splitOnMatch(props.item.name ?? 'Untitled item', props.query))
/** A lead time of 21 days or more is itself a warning. */
const longLead = computed(
  () => props.item.lead_time_days !== null && props.item.lead_time_days >= 21,
)

/** Says what is missing, in words, where the value should be. */
const incompleteFlag = computed(() => {
  const missing: string[] = []
  if (!props.item.name) missing.push('no name')
  if (!props.item.group) missing.push('no group')
  return missing.length > 0 ? missing.join(' · ') : null
})

/** A dropped line is not missing a supplier — nothing is being reordered for it. */
const missingSupplier = computed(
  () => props.item.supplier_url === null && props.item.discontinued_at === null,
)
</script>

<template>
  <div
    class="row"
    :class="{ 'row--low-stock': urgent }"
    role="row"
    tabindex="0"
    @click="$emit('open')"
    @keydown.enter.prevent="$emit('open')"
    @keydown.space.prevent="$emit('open')"
  >
    <span class="cell cell--name" role="cell">
      <SText type="ui">
        <template v-for="(part, index) in nameParts" :key="index">
          <mark v-if="part.match" class="match">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </SText>
      <SBadge v-if="item.stock_status === 'low'" variant="low-stock" size="row">reorder</SBadge>
      <SBadge v-else-if="item.stock_status === 'out'" variant="source-to-order" size="row">
        source to order
      </SBadge>
      <SBadge v-else-if="item.stock_status === 'negative'" variant="draft" size="row">
        awaiting shipment · {{ formatDelta(item.stock_on_hand) }}
      </SBadge>
      <SBadge v-if="incompleteFlag" variant="incomplete" size="row">{{ incompleteFlag }}</SBadge>
      <SBadge v-if="missingSupplier" variant="incomplete" size="row">no supplier link</SBadge>
      <SBadge
        v-if="item.selling_price_override_pesewas !== null"
        variant="overridden"
        size="row"
      >
        price overridden
      </SBadge>
    </span>

    <SText v-if="item.group" type="cell-meta" role="cell">{{ item.group.name }}</SText>
    <SText v-else type="cell-meta" color="risk" role="cell">—</SText>

    <span class="cell cell--num" role="cell">
      <SText v-if="item.stock_status === 'low'" type="money" class="stock-low"
        >{{ item.stock_on_hand }}<SText type="money" color="micro" class="stock-denominator"
          >&#32;/ {{ item.reorder_level }}</SText
        ></SText
      >
      <SText v-else type="money" :color="item.stock_on_hand === 0 ? 'fg-2-soft' : undefined">
        {{ item.stock_on_hand }}
      </SText>
    </span>

    <SText type="money" color="fg-2" class="cell--num" role="cell">
      {{ formatMoney(item.landed_unit_cost_pesewas) }}
    </SText>

    <SText type="money" class="cell--num" role="cell">
      {{ formatMoney(item.selling_price_pesewas) }}
    </SText>

    <SText
      type="money"
      :color="item.margin_bps === null ? 'fg-2-soft' : 'fg-2'"
      class="cell--num"
      role="cell"
    >
      {{ item.margin_bps === null ? '—' : formatMarginBps(item.margin_bps) }}
    </SText>

    <SText
      type="cell-meta"
      :color="longLead ? 'risk' : undefined"
      class="cell--num"
      role="cell"
    >
      {{ item.lead_time_days === null ? '—' : formatLead(item.lead_time_days) }}
    </SText>
  </div>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 2.6fr 1fr 0.9fr 1fr 1fr 0.9fr 0.7fr;
  gap: 14px;
  padding: 13px 20px;
  border-bottom: 1px solid var(--color-divider);
  align-items: center;
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.row:last-child {
  border-bottom: none;
}

.row:hover {
  background: var(--color-row-hover);
}

.row:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

/* Stock urgency is the only state that tints a row. */
.row--low-stock {
  background: var(--color-row-risk-tint);
}

.row--low-stock:hover {
  background: var(--color-row-hover-risk);
}

.cell--name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cell--num {
  text-align: right;
}

.match {
  background: var(--color-match-highlight);
  color: inherit;
  border-radius: 3px;
}

.stock-low {
  font-weight: 600;
  color: var(--color-risk);
}

.stock-denominator {
  font-weight: 400;
}
</style>

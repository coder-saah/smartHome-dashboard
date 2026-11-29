<script setup lang="ts">
import { computed } from 'vue'
import { SBadge, SText } from '@/components/atoms'
import type { ApiItem } from '@/types/api'
import { formatDelta } from '@/types/item'
import { formatCount, formatLead, formatMoney, splitOnMatch } from '@/utils/format'

const props = defineProps<{
  item: ApiItem
  query: string
  /** Set when the row was pulled in by a keyword rather than its name. */
  matchedKeyword?: string | null
  /** The restock filter is on: the lead time is what he reads, so it is bold. */
  boldLead?: boolean
}>()

defineEmits<{ open: [] }>()

/** The server's `stock_status`. Below zero is quiet: it is awaiting a shipment. */
const urgent = computed(
  () => props.item.stock_status === 'low' || props.item.stock_status === 'out',
)

const nameParts = computed(() => splitOnMatch(props.item.name ?? 'Untitled item', props.query))

/** Below zero reads with a true minus, as the badge does. */
const stockLine = computed(() => {
  const stock = props.item.stock_on_hand
  return `${stock < 0 ? formatDelta(stock) : formatCount(stock)} in stock`
})

/** Only a row that wants stock says how long stock takes; null when none is recorded. */
const leadLine = computed(() => {
  const { stock_status: status, lead_time_days: lead } = props.item
  if (status === 'fine' || lead === null) return null
  return `${formatLead(lead)} lead`
})

/** A keyword-only hit is shown so the row explains why it is here. */
const keywordParts = computed(() =>
  props.matchedKeyword ? splitOnMatch(props.matchedKeyword, props.query) : null,
)
</script>

<template>
  <div
    class="row"
    :class="{ 'row--low-stock': urgent }"
    tabindex="0"
    role="button"
    @click="$emit('open')"
    @keydown.enter.prevent="$emit('open')"
    @keydown.space.prevent="$emit('open')"
  >
    <span class="left">
      <SText type="list-title">
        <template v-for="(part, index) in nameParts" :key="index">
          <mark v-if="part.match" class="match">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </SText>
      <SText type="list-meta" :color="urgent ? 'risk' : undefined">
        {{ stockLine }}<template v-if="leadLine"
          >&#32;·&#32;<strong v-if="boldLead" class="lead">{{ leadLine }}</strong
          ><template v-else>{{ leadLine }}</template></template
        ><template v-if="keywordParts"
          >&#32;·&#32;<template v-for="(part, index) in keywordParts" :key="index"
            ><mark v-if="part.match" class="match">{{ part.text }}</mark
            ><template v-else>{{ part.text }}</template></template
          ></template
        >
      </SText>
    </span>

    <span class="right">
      <SText type="list-figure">{{ formatMoney(item.selling_price_pesewas) }}</SText>
      <SText type="cell-meta" color="fg-2">
        cost {{ formatMoney(item.landed_unit_cost_pesewas) }}
      </SText>
      <SBadge v-if="item.stock_status === 'low'" variant="low-stock" class="flag">
        low stock · {{ formatCount(item.stock_on_hand) }}
      </SBadge>
      <SBadge v-else-if="item.stock_status === 'out'" variant="source-to-order" class="flag">
        source to order
      </SBadge>
      <SBadge v-else-if="item.stock_status === 'negative'" variant="draft" class="flag">
        awaiting shipment · {{ formatDelta(item.stock_on_hand) }}
      </SBadge>
    </span>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-divider);
  min-height: 72px;
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.row:hover {
  background: var(--color-row-hover);
}

.row:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

.row--low-stock {
  background: var(--color-row-risk-tint);
}

.row--low-stock:hover {
  background: var(--color-row-hover-risk);
}

.left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex: none;
}

/* The stock chip sits under the figures, clear of the cost line. */
.flag {
  margin-top: 4px;
}

/* With the restock filter on, the lead time is the figure he reads. */
.lead {
  font-weight: 500;
}

.match {
  background: var(--color-match-highlight);
  color: inherit;
  border-radius: 3px;
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { SButton, SText } from '@/components/atoms'
import { DELTA_COLOR, formatDelta, movementKind } from '@/types/item'
import type { ApiMovement } from '@/types/itemApi'
import { formatMovementCause, formatMovementReason, formatShortDate } from '@/utils/format'

/**
 * Every change to stock, nothing overwritten. There is no total field anywhere on
 * this screen: a count only moves through a movement that carries a reason.
 */
const props = defineProps<{
  /** Newest first, as `GET /items/{id}/movements` returns them. */
  movements: ApiMovement[]
  /** The item's `stock_on_hand`, which the balance column is walked back from. */
  stockOnHand: number
}>()

defineEmits<{ adjust: []; open: [movement: ApiMovement] }>()

/**
 * Stock after each row. Not on the wire: the newest row's balance *is* stock on
 * hand, and each older one is the row after it less that row's delta.
 */
const balances = computed(() => {
  let balance = props.stockOnHand
  return props.movements.map((movement) => {
    const after = balance
    balance -= movement.quantity_delta
    return after
  })
})

/**
 * A row leads somewhere only when it has a cause — the shipment that brought it,
 * the job that used it. A hover on a write-off would promise a screen that isn't there.
 */
const linked = (movement: ApiMovement) => formatMovementCause(movement) !== null
</script>

<template>
  <div class="card">
    <div class="head">
      <SText type="pane-title" as="h2">Movements</SText>
      <SText type="hint">every change, nothing overwritten</SText>
    </div>

    <component
      :is="linked(movement) ? 'button' : 'div'"
      v-for="(movement, index) in movements"
      :key="movement.id"
      class="row"
      :class="{
        'row--linked': linked(movement),
        'row--last': index === movements.length - 1,
      }"
      :type="linked(movement) ? 'button' : undefined"
      @click="linked(movement) && $emit('open', movement)"
    >
      <SText type="cell-meta">{{ formatShortDate(movement.occurred_at) }}</SText>
      <span class="what">
        <SText type="row-meta" color="fg">{{ formatMovementReason(movement) }}</SText>
        <SText v-if="formatMovementCause(movement)" type="cell-meta" color="fg-2">
          {{ formatMovementCause(movement) }}
        </SText>
        <SText v-if="movement.note" type="row-meta" color="fg-2">
          {{ movement.note }}
        </SText>
      </span>
      <!-- Received is action, a loss is risk, an ordinary outflow is neither. -->
      <SText
        type="money"
        :color="DELTA_COLOR[movementKind(movement.reason, movement.quantity_delta)]"
        class="figure"
      >
        {{ formatDelta(movement.quantity_delta) }}
      </SText>
      <SText type="money" color="fg-2-soft" class="figure">{{ balances[index] }}</SText>
    </component>

    <div class="foot">
      <SButton variant="secondary" size="sm" @click="$emit('adjust')">Adjust count</SButton>
      <SText type="caption">
        Adjusting asks for a reason and writes a movement — it never edits the total.
      </SText>
    </div>
  </div>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  overflow: hidden;
}

.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-line);
}

.row {
  display: grid;
  grid-template-columns: 74px 1fr 56px 56px;
  gap: 10px;
  align-items: center;
  padding: 10px 16px;
  border-bottom: 1px solid var(--color-divider);
    /* A table row, not a form: no box, no radius, full width. */
  background: none;
  border-left: none;
  border-right: none;
  border-top: none;
  text-align: left;
  width: 100%;
  font: inherit;
  color: inherit;
}

/* Flagged by index, not `:last-of-type`, which counts buttons and divs apart and
   would match twice when only some rows link somewhere. */
.row--last {
  border-bottom: none;
}

/* Only a row that leads somewhere reacts. */
.row--linked {
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.row--linked:hover {
  background: var(--color-surface);
}

.row--linked:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

/* Reason, cause, then his note; a long note wraps rather than hides. */
.what {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
  min-width: 0;
}

.figure {
  text-align: right;
}

.foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: var(--color-surface);
  border-top: 1px solid var(--color-line);
}
</style>

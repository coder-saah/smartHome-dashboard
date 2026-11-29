<script setup lang="ts">
import { SText } from '@/components/atoms'
import { DELTA_COLOR, formatDelta, movementKind } from '@/types/item'
import type { ApiMovement } from '@/types/itemApi'
import { formatMovementCause, formatMovementReason, formatShortDate } from '@/utils/format'

/**
 * No balance and no note: at 390px the question is what happened, what caused it
 * and when. The head counts the rows under it, so the label can never disagree
 * with what is on screen.
 */
defineProps<{ movements: ApiMovement[] }>()

defineEmits<{ openAll: [] }>()

/** `SH-014 · 12 Aug` — the cause when there is one, then the date. */
const meta = (movement: ApiMovement) =>
  [formatMovementCause(movement), formatShortDate(movement.occurred_at)]
    .filter(Boolean)
    .join(' · ')
</script>

<template>
  <div class="block">
    <button type="button" class="head" @click="$emit('openAll')">
      <SText type="pane-title" as="h2">Movements</SText>
      <SText type="hint">last {{ movements.length }}</SText>
    </button>

    <div
      v-for="(movement, index) in movements"
      :key="movement.id"
      class="row"
      :class="{ 'row--last': index === movements.length - 1 }"
    >
      <span class="what">
        <SText type="row-meta" color="fg">{{ formatMovementReason(movement) }}</SText>
        <SText type="cell-meta" color="fg-2">{{ meta(movement) }}</SText>
      </span>
      <SText
        type="money"
        :color="DELTA_COLOR[movementKind(movement.reason, movement.quantity_delta)]"
      >
        {{ formatDelta(movement.quantity_delta) }}
      </SText>
    </div>
  </div>
</template>

<style scoped>
.block {
  display: flex;
  flex-direction: column;
}

.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: var(--hit-min);
  padding: 12px 16px;
  background: none;
  border: none;
  border-bottom: 1px solid var(--color-divider);
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease-out;
}

.head:hover {
  background: var(--color-surface);
}

.head:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-divider);
}

.row--last {
  border-bottom: none;
}

.what {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
</style>

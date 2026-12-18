<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { SInput, SText } from '@/components/atoms'
import { toMinor, type SharedCost } from '@/types/shipment'
import { formatMoney } from '@/utils/format'

const props = defineProps<{
  cost: SharedCost
  /**
   * A row he is naming right now holds fields. A row he has finished with reads
   * as a figure with an `×` beside it; reaching for its name or its figure
   * opens it again, with the caret in the field he reached for.
   */
  editing: boolean
  blank: boolean
  last: boolean
}>()

const emit = defineEmits<{
  'update:cost': [cost: SharedCost]
  edit: []
  leave: []
  remove: []
}>()

const rowEl = ref<HTMLDivElement | null>(null)
const removeEl = ref<HTMLButtonElement | null>(null)
const labelOpenEl = ref<HTMLButtonElement | null>(null)
const amountOpenEl = ref<HTMLButtonElement | null>(null)
const labelInput = ref<InstanceType<typeof SInput> | null>(null)
const amountInput = ref<InstanceType<typeof SInput> | null>(null)

/**
 * Reaching for the `×` is not reaching for the row. Pressing it focuses it
 * before the click lands; if that focus opened the row for editing, the row
 * would swap to its fields and take the button out of the DOM, so the click
 * that was meant to remove it would never arrive.
 */
function onFocusIn(event: FocusEvent) {
  if (event.target === removeEl.value) return
  if (event.target === labelOpenEl.value) return openAt('label')
  if (event.target === amountOpenEl.value) return openAt('amount')
  emit('edit')
}

/**
 * Reaching for a finished row's name or figure opens it; once its fields
 * render, the caret goes to the one he reached for. Focus is the keyboard's
 * way in. The click is the mouse's: Safari, and Firefox on macOS, do not focus
 * a button that is clicked, so for them the click is the only signal there is.
 * Where the click does focus the button, the row has already swapped to its
 * fields before the click would land, and opening twice is harmless.
 */
function openAt(field: 'label' | 'amount') {
  emit('edit')
  const input = field === 'label' ? labelInput : amountInput
  void nextTick(() => input.value?.focus())
}

const patch = (fields: Partial<SharedCost>) => emit('update:cost', { ...props.cost, ...fields })

/**
 * Moving between this row's two fields is not leaving it. Nor is the swap from
 * text to fields: the text that took focus leaves the DOM before the field it
 * hands focus to arrives, so the check waits until focus has settled.
 */
let leaveTimer: ReturnType<typeof setTimeout> | undefined

// A row that is gone (removed, or the draft swapped) has nothing to leave.
onBeforeUnmount(() => clearTimeout(leaveTimer))

function onFocusOut(event: FocusEvent) {
  if (rowEl.value?.contains(event.relatedTarget as Node)) return
  clearTimeout(leaveTimer)
  leaveTimer = setTimeout(() => {
    leaveTimer = undefined
    if (rowEl.value?.contains(document.activeElement)) return
    // Focus went straight to another row, which is now the one open: leaving
    // this one must not close that one.
    if (!props.editing) return
    emit('leave')
  })
}
</script>

<template>
  <div
    ref="rowEl"
    class="row"
    :class="{ 'row--last': last }"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <template v-if="editing || blank">
      <SInput
        ref="labelInput"
        size="row"
        dashed
        placeholder="Name a cost…"
        aria-label="Cost name"
        :model-value="cost.label"
        @update:model-value="patch({ label: $event })"
      />
      <SInput
        ref="amountInput"
        size="row-figure"
        dashed
        mono
        align="right"
        placeholder="0.00"
        aria-label="Cost amount in cedis"
        :model-value="cost.amount"
        @update:model-value="patch({ amount: $event })"
      />
      <span />
    </template>

    <template v-else>
      <button
        ref="labelOpenEl"
        type="button"
        class="open"
        :aria-label="`Edit ${cost.label}`"
        @click="openAt('label')"
      >
        <SText type="cell">{{ cost.label }}</SText>
      </button>
      <button
        ref="amountOpenEl"
        type="button"
        class="open num"
        :aria-label="`Edit amount of ${cost.label}`"
        @click="openAt('amount')"
      >
        <SText type="money">{{ formatMoney(toMinor(cost.amount)) }}</SText>
      </button>
      <!-- Immediate, no confirm: it can be retyped in the blank row below. -->
      <button
        ref="removeEl"
        type="button"
        class="remove"
        :aria-label="`Remove ${cost.label}`"
        @click="$emit('remove')"
      >
        ×
      </button>
    </template>
  </div>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 1.6fr 1fr 24px;
  gap: 10px;
  padding: 9px 20px;
  border-bottom: 1px solid var(--color-divider);
  align-items: center;
}

/* A field's own intrinsic width must not widen a column. */
.row > * {
  min-width: 0;
}

/* The blank row closes the table, so its rule is the table's own. */
.row--last {
  border-bottom-color: var(--color-line);
}

.num {
  text-align: right;
}

/* A finished cost's name and figure: they read as text, and reaching for
   either opens the row's fields. */
.open {
  display: block;
  padding: 0;
  border: none;
  background: none;
  text-align: left;
  cursor: text;
  /* A long label wraps, as it did when it was plain text. */
  overflow-wrap: anywhere;
}

.open.num {
  text-align: right;
}

.open:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
  border-radius: var(--radius-flag);
}

.remove {
  padding: 0;
  border: none;
  background: none;
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1;
  text-align: right;
  color: var(--color-fg-3);
  cursor: pointer;
  transition: color 120ms ease-out;
}

.remove:hover {
  color: var(--color-risk);
}

.remove:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
  border-radius: var(--radius-flag);
}
</style>

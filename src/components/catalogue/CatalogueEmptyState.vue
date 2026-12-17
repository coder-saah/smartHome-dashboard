<script setup lang="ts">
import { SButton, SText } from '@/components/atoms'

/**
 * Why there are no rows, and the one thing to do about it:
 * `empty` — nothing in the catalogue yet; `query` — the typed name matched
 * nothing; `filters` — the chips or the group left nothing.
 */
defineProps<{
  kind: 'empty' | 'query' | 'filters'
  query: string
  /** The phone door is 48px; the laptop primary is 44px. */
  phone?: boolean
}>()

defineEmits<{ addQuery: []; addItem: []; clearFilters: [] }>()
</script>

<template>
  <div class="empty">
    <template v-if="kind === 'query'">
      <SText type="heading" as="h2">Nothing matches &ldquo;{{ query }}&rdquo;</SText>
      <SText type="body" color="fg-2">
        Nothing in the catalogue carries that name or keyword.
      </SText>
      <SButton :size="phone ? 'lg' : 'md'" @click="$emit('addQuery')">
        Add &ldquo;{{ query }}&rdquo;
      </SButton>
    </template>

    <template v-else-if="kind === 'filters'">
      <SText type="heading" as="h2">No items match these filters</SText>
      <SText type="body" color="fg-2">Nothing in the catalogue fits all of them at once.</SText>
      <SButton variant="secondary" :size="phone ? 'lg' : 'md'" @click="$emit('clearFilters')">
        Clear filters
      </SButton>
    </template>

    <template v-else>
      <SText type="heading" as="h2">The catalogue is empty</SText>
      <SText type="body" color="fg-2">
        Add an item by hand, or log a shipment and name its lines as you go.
      </SText>
      <SButton :size="phone ? 'lg' : 'md'" @click="$emit('addItem')">Add an item</SButton>
    </template>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 48px 20px;
}
</style>

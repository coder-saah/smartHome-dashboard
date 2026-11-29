<script setup lang="ts">
import { computed } from 'vue'
import { STagInput, SText } from '@/components/atoms'

/** The words, after the figures. Read-only — editing is one tap away. */
const props = defineProps<{
  keywords: string[]
  notes: string
  supplier: string
  leadDays: string
  reorderLevel: string
}>()

/**
 * The note's first sentence — the whole thing is a tap away in Edit. Cut at the
 * sentence rather than clamped, so it never ends mid-word.
 */
const shortNote = computed(() => {
  const trimmed = props.notes.trim()
  const end = trimmed.indexOf('. ')
  return end === -1 ? trimmed : trimmed.slice(0, end + 1)
})

/** The three facts he needs when the answer is "we'd have to order it". */
const supplierLine = computed(() =>
  [
    props.supplier,
    `${props.leadDays} d lead`,
    props.reorderLevel && `reorder at ${props.reorderLevel}`,
  ]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <div class="info">
    <STagInput :model-value="keywords" readonly aria-label="Keywords" />
    <SText type="cell" as="p" color="fg-2" class="note">{{ shortNote }}</SText>
    <SText type="list-meta">{{ supplierLine }}</SText>
  </div>
</template>

<style scoped>
.info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid var(--color-line);
}

.note {
  line-height: 1.6;
}
</style>

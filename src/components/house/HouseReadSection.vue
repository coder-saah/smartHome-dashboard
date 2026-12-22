<script setup lang="ts">
import { SBanner, SButton, SText } from '@/components/atoms'
import RoomsSkeleton from '@/components/house/RoomsSkeleton.vue'
import { RETRY } from '@/data/houseVisitCopy'

// One block of the phone's house read: it loads, fails and retries on its own.
defineProps<{
  index?: string
  title?: string
  loading: boolean
  failed: boolean
  failedText: string
  rows?: number
  /** The body runs edge to edge, for rows that carry their own padding. */
  flush?: boolean
}>()

defineEmits<{ retry: [] }>()
</script>

<template>
  <section class="section">
    <SText v-if="title" type="micro" color="micro" as="h2" class="pad">
      <span v-if="index" class="index">{{ index }}</span>{{ title }}
    </SText>

    <SBanner v-if="failed" variant="error" class="pad">
      {{ failedText }}
      <template #action>
        <SButton variant="secondary" size="lg" @click="$emit('retry')">{{ RETRY }}</SButton>
      </template>
    </SBanner>

    <RoomsSkeleton v-else-if="loading" size="phone" :rows="rows ?? 2" />

    <div v-else :class="{ pad: !flush }"><slot /></div>
  </section>
</template>

<style scoped>
.section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid var(--color-line);
}

.pad {
  margin: 0 16px;
}

.index {
  margin-right: 8px;
}
</style>

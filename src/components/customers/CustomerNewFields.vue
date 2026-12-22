<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSources } from '@/api/hooks/customers'
import { SBadge, SCombobox, SInput, SText } from '@/components/atoms'
import CustomerNameFields from './CustomerNameFields.vue'
import type { CustomerDraft } from '@/types/customers'

const props = defineProps<{
  draft: CustomerDraft
  /** `phone` is D3's 48px door; `md` the laptop dialog's. */
  size?: 'phone' | 'md'
}>()

const emit = defineEmits<{ phoneLeft: [] }>()

/** What he has typed before, most-used first. The list starts empty and grows from use. */
const sourcesQuery = useSources()
const sourceOptions = computed(() =>
  (sourcesQuery.data.value ?? []).map(({ source }) => ({ label: source, value: source })),
)

// A pick empties the field's query straight after setting the value; that empty
// query is not him clearing it.
let picked = false
function pickSource(value: string | number) {
  props.draft.source = String(value)
  picked = true
}
function typeSource(value: string) {
  if (picked && value === '') {
    picked = false
    return
  }
  picked = false
  props.draft.source = value
}

/** The name is the first thing typed, wherever this form is opened. */
const nameFields = ref<InstanceType<typeof CustomerNameFields> | null>(null)
defineExpose({ focus: () => nameFields.value?.focus() })
</script>

<template>
  <div class="fields">
    <!-- Name and Phone are shared with block F's edit form; what follows is
         this form's own, because it is only asked when a record is started. -->
    <CustomerNameFields
      ref="nameFields"
      :fields="draft"
      :size="size"
      phone-required
      @phone-left="emit('phoneLeft')"
    />

    <SInput
      v-model="draft.alt_phone"
      label="Second phone · optional"
      :size="size ?? 'phone'"
      type="tel"
      mono
    />

    <SInput
      v-model="draft.email"
      label="Email · optional"
      :size="size ?? 'phone'"
      type="email"
    />

    <!-- Picked from what he has typed before, or typed fresh; never a block. -->
    <SCombobox
      :model-value="draft.source"
      :options="sourceOptions"
      label="How they heard · optional"
      placeholder="e.g. referral, signboard"
      :size="size ?? 'phone'"
      free-text
      keep-query
      @update:model-value="pickSource"
      @update:query="typeSource"
    />

    <SInput
      v-model="draft.asked"
      label="What she asked about · optional"
      :size="size ?? 'phone'"
      placeholder="e.g. cameras first, lights later"
    />

    <!-- Display copy: he is told what will happen, not asked to choose it. -->
    <span class="starts-as">
      <SText type="row-meta" color="fg-2-soft">Starts as</SText>
      <SBadge variant="category-outlined" size="inline">enquiry</SBadge>
      <SText type="row-meta" color="fg-2-soft">· today counts as first contact</SText>
    </span>
  </div>
</template>

<style scoped>
.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.starts-as {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>

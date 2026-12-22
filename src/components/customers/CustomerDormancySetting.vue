<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { updateDormancySettings } from '@/api/customers'
import { customerKeys, settingsKeys, useDormancySettings } from '@/api/hooks/customers'
import { SInput, SText } from '@/components/atoms'
import { useSaveReporter } from '@/composables/useSaveState'

/**
 * The dormancy threshold, changed where it is read. Kept on leaving the field,
 * with no save button; the app bar says where it got to.
 */
const settingsQuery = useDormancySettings()
const queryClient = useQueryClient()
const save = useSaveReporter()

const current = computed(() => settingsQuery.data.value?.dormant_after_days ?? null)
const draft = ref('')
const error = ref('')

watch(current, (days) => (draft.value = days === null ? '' : String(days)), { immediate: true })

async function commit() {
  const days = Number(draft.value.trim())
  if (!Number.isInteger(days) || days < 1) {
    error.value = 'whole days, 1 or more'
    return
  }
  error.value = ''
  if (days === current.value) return

  save.saving()
  try {
    const settings = await updateDormancySettings(days)
    queryClient.setQueryData(settingsKeys.dormancy(), settings)
    queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
    save.saved()
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : 'not saved'
    save.failed()
  }
}
</script>

<template>
  <span class="setting">
    <SText type="cell-meta" color="fg-2-soft">
      Dormant is set by the calendar, never by hand — after
    </SText>
    <SInput
      v-model="draft"
      class="days"
      size="row-figure"
      mono
      align="right"
      input-mode="numeric"
      aria-label="Quiet days after a quote before someone goes dormant"
      :disabled="current === null"
      @focusout="commit"
      @keydown.enter="commit"
    />
    <SText type="cell-meta" color="fg-2-soft">quiet days after a quote</SText>
    <SText v-if="error" type="cell-meta" color="risk">{{ error }}</SText>
  </span>
</template>

<style scoped>
.setting {
  display: flex;
  align-items: center;
  gap: 8px;
}

.days {
  width: 64px;
}
</style>

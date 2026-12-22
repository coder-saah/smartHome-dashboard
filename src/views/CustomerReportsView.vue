<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { mergeSources } from '@/api/customers'
import { customerKeys, usePoorInternetHouses, useSources } from '@/api/hooks/customers'
import { SBadge, SBanner, SButton, SSelect, SText } from '@/components/atoms'
import AppLayout from '@/components/app/AppLayout.vue'
import { INTERNET_FLAG } from '@/types/house'

/**
 * Where his people came from (CUS-17) and which houses have poor or no
 * internet (CUS-10). Both are served as shown; nothing here is counted.
 */
const queryClient = useQueryClient()
const sourcesQuery = useSources()
const housesQuery = usePoorInternetHouses()

const sources = computed(() => sourcesQuery.data.value ?? [])
const sourceOptions = computed(() =>
  sources.value.map(({ source }) => ({ label: source, value: source })),
)

const from = ref('')
const to = ref('')
const merging = ref(false)
const mergeError = ref('')

const canMerge = computed(
  () => from.value !== '' && to.value !== '' && from.value !== to.value && !merging.value,
)

/** Everyone who came by `from` now came by `to`; nobody loses where they came from. */
async function merge() {
  if (!canMerge.value) return
  merging.value = true
  mergeError.value = ''
  try {
    const next = await mergeSources(from.value, to.value)
    queryClient.setQueryData(customerKeys.sources(), next)
    queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
    from.value = ''
    to.value = ''
  } catch (error) {
    mergeError.value = error instanceof Error ? error.message : 'Could not merge them.'
  } finally {
    merging.value = false
  }
}
</script>

<template>
  <AppLayout>
    <div class="body">
      <section class="pane" aria-labelledby="sources-title">
        <SText id="sources-title" type="pane-title" as="h2">How they heard</SText>

        <SBanner v-if="sourcesQuery.isError.value" variant="error">
          Could not read the sources.
        </SBanner>
        <SText v-else-if="sourcesQuery.isPending.value" type="row-meta" color="fg-2-soft">
          Reading…
        </SText>
        <SText v-else-if="sources.length === 0" type="cell" color="fg-2">
          — nothing recorded yet —
        </SText>

        <div v-else class="table" role="table">
          <div class="row row--head" role="row">
            <SText type="column-header" color="micro" role="columnheader">Source</SText>
            <SText type="column-header" color="micro" role="columnheader" class="figure">
              People
            </SText>
            <SText type="column-header" color="micro" role="columnheader" class="figure">
              Became customers
            </SText>
          </div>
          <div v-for="entry in sources" :key="entry.source" class="row" role="row">
            <SText type="cell" role="cell">{{ entry.source }}</SText>
            <SText type="count" role="cell" class="figure">{{ entry.people }}</SText>
            <SText type="count" role="cell" class="figure">{{ entry.became_customers }}</SText>
          </div>
        </div>

        <div v-if="sources.length > 1" class="merge">
          <SSelect v-model="from" label="Merge" placeholder="Pick one…" :options="sourceOptions" />
          <SSelect v-model="to" label="into" placeholder="Pick one…" :options="sourceOptions" />
          <SButton variant="secondary" :disabled="!canMerge" @click="merge">
            {{ merging ? 'Merging…' : 'Merge' }}
          </SButton>
        </div>
        <SText v-if="mergeError" type="row-meta" color="risk">{{ mergeError }}</SText>
      </section>

      <section class="pane" aria-labelledby="internet-title">
        <SText id="internet-title" type="pane-title" as="h2">Weak or no internet</SText>

        <SBanner v-if="housesQuery.isError.value" variant="error">
          Could not read the houses.
        </SBanner>
        <SText v-else-if="housesQuery.isPending.value" type="row-meta" color="fg-2-soft">
          Reading…
        </SText>
        <SText
          v-else-if="(housesQuery.data.value ?? []).length === 0"
          type="cell"
          color="fg-2"
        >
          — every house is reliable or not yet known —
        </SText>

        <div v-else class="houses">
          <RouterLink
            v-for="house in housesQuery.data.value"
            :key="house.id"
            :to="{ name: 'house-detail', params: { id: house.customer_id, houseId: house.id } }"
            class="house"
          >
            <SText type="ui">{{ house.label?.trim() || 'Unnamed house' }}</SText>
            <SBadge variant="category-outlined" size="status">
              {{ INTERNET_FLAG[house.internet_quality] }}
            </SBadge>
            <SText v-if="house.internet_notes" type="row-meta" color="fg-2">
              {{ house.internet_notes }}
            </SText>
          </RouterLink>
        </div>
      </section>
    </div>
  </AppLayout>
</template>

<style scoped>
.body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-content: start;
  gap: 32px;
  padding: 24px 32px;
}

.pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 128px;
  gap: 16px;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--color-line);
}

.figure {
  text-align: right;
}

.merge {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.houses {
  display: flex;
  flex-direction: column;
}

.house {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px;
  border-bottom: 1px solid var(--color-line);
  text-decoration: none;
  transition: background-color 120ms ease-out;
}

.house:hover {
  background: var(--color-row-hover);
}

.house:focus-visible {
  outline: 2px solid var(--color-action);
}

@media (max-width: 899px) {
  .body {
    grid-template-columns: 1fr;
    padding: 20px 16px;
  }
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCatalogueGroups, useCatalogueItems, useCatalogueSummary } from '@/api/hooks/catalogue'
import AppLayout from '@/components/app/AppLayout.vue'
import CatalogueEmptyState from '@/components/catalogue/CatalogueEmptyState.vue'
import CatalogueFooter from '@/components/catalogue/CatalogueFooter.vue'
import CataloguePhoneActionBar from '@/components/catalogue/CataloguePhoneActionBar.vue'
import CataloguePhoneFilters from '@/components/catalogue/CataloguePhoneFilters.vue'
import CataloguePhoneHeader from '@/components/catalogue/CataloguePhoneHeader.vue'
import CataloguePhoneRow from '@/components/catalogue/CataloguePhoneRow.vue'
import CataloguePhoneSkeleton from '@/components/catalogue/CataloguePhoneSkeleton.vue'
import CataloguePhoneStrip from '@/components/catalogue/CataloguePhoneStrip.vue'
import CatalogueSummaryStrip from '@/components/catalogue/CatalogueSummaryStrip.vue'
import CatalogueTable from '@/components/catalogue/CatalogueTable.vue'
import CatalogueToolbar from '@/components/catalogue/CatalogueToolbar.vue'
import { useCatalogueList } from '@/composables/useCatalogueList'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { useOnline } from '@/composables/useOnline'
import type { ApiItem } from '@/types/api'
import SBanner from '@/components/atoms/SBanner.vue'
import { SButton, SText } from '@/components/atoms'
import { formatCount } from '@/utils/format'

/** Below ~900px the phone layout takes over. There is no third layout. */
const isPhone = useMediaQuery('(max-width: 899px)')

const router = useRouter()

const online = useOnline()

// Four calls, four fates. The rows, the figures and the filter's options each
// render from their own query, so a summary that 500s costs the screen its
// figures and not its rows. The restock rows are the server's own list — the
// same rule as `items_needing_restock` — so the chip's count and its rows agree.
// Fetched up front, so the tap on the count is instant.
const itemsQuery = useCatalogueItems()
const restockQuery = useCatalogueItems({ lowStock: true, sort: 'stock' })
const groupsQuery = useCatalogueGroups()
const summaryQuery = useCatalogueSummary()

const items = computed(() => itemsQuery.data.value ?? [])
const restockItems = computed(() => restockQuery.data.value ?? [])
const groups = computed(() => groupsQuery.data.value ?? [])
// Undefined until it lands: the strip shows its loading state and the chips wait.
const summary = computed(() => summaryQuery.data.value)

const {
  query,
  debouncedQuery,
  groupFilter,
  lowStockOnly,
  attentionOnly,
  sortColumn,
  sortDirection,
  filteredItems,
  visibleItems,
  toggleSort,
  matchedKeyword,
  totalCount,
  groupCount,
  isFiltered,
  clearFilters,
} = useCatalogueList(items, groups, restockItems)

/** Whichever read the rows are coming from right now. */
const rowsQuery = computed(() => (lowStockOnly.value ? restockQuery : itemsQuery))

// `isPending` is "nothing cached yet", so revalidating a list already on screen
// never puts the skeleton back over it.
const loading = computed(() => rowsQuery.value.isPending.value)
const loadError = computed(() => rowsQuery.value.isError.value)

/** The phone keeps the restock list in the server's order: most urgent first. */
const phoneItems = computed(() => (lowStockOnly.value ? filteredItems.value : visibleItems.value))

const toggleLowStock = () => (lowStockOnly.value = !lowStockOnly.value)

const showEmptyState = computed(() => !loading.value && visibleItems.value.length === 0)

/** A typed name is offered as the item to add; otherwise say what left nothing. */
const emptyKind = computed(() => {
  if (debouncedQuery.value.trim() !== '') return 'query'
  if (totalCount.value === 0) return 'empty'
  return 'filters'
})

// A shipment started from here has no ref yet — it is numbered by the save.
const logShipment = () => router.push({ name: 'shipment-new' })

const openItem = (item: ApiItem) =>
  router.push({ name: 'item-detail', params: { id: item.id } })

// An item started from here has no id either — the create mints it.
const addItemManually = () => router.push({ name: 'item-new' })

// The search that found nothing is the name he is about to add, carried over
// rather than typed twice.
const addFromQuery = () =>
  router.push({ name: 'item-new', query: { name: debouncedQuery.value.trim() } })
</script>

<template>
  <!-- The phone frame carries its own header, so the app bar and tabs stay off it. -->
  <AppLayout :chrome="!isPhone">
    <!-- A2 — phone 390 -->
    <template v-if="isPhone">
      <CataloguePhoneHeader v-model:query="query" :total-count="totalCount" :offline="!online" />
      <!-- The restock count and the Low stock chip are one toggle. -->
      <CataloguePhoneStrip
        :summary="summary"
        :error="summaryQuery.isError.value"
        :restock-only="lowStockOnly"
        @toggle-restock="toggleLowStock"
      />
      <!-- The chip counts are the server's, from `GET /summary`, so `low stock · 4`
           can never label a filter that then shows a different number of rows. -->
      <CataloguePhoneFilters
        v-model:group-filter="groupFilter"
        :groups="groups"
        :low-stock-count="summary?.items_needing_restock"
        :attention-count="summary?.items_needing_attention"
        :low-stock-only="lowStockOnly"
        :attention-only="attentionOnly"
        @toggle-low-stock="toggleLowStock"
        @toggle-attention="attentionOnly = !attentionOnly"
      />

      <div v-if="lowStockOnly && !loading && !loadError" class="restock-line">
        <SText type="list-meta" color="fg-2" role="status" aria-live="polite">
          {{ formatCount(phoneItems.length) }} of {{ formatCount(totalCount) }} · needing restock
        </SText>
        <SButton variant="link" class="show-all" @click="lowStockOnly = false">Show all</SButton>
      </div>

      <SBanner v-if="loadError" variant="error">
        Could not load the catalogue.
      </SBanner>
      <CataloguePhoneSkeleton v-else-if="loading" />
      <CatalogueEmptyState
        v-else-if="showEmptyState"
        phone
        :kind="emptyKind"
        :query="debouncedQuery.trim()"
        @add-query="addFromQuery"
        @add-item="addItemManually"
        @clear-filters="clearFilters"
      />
      <div v-else class="phone-rows">
        <CataloguePhoneRow
          v-for="item in phoneItems"
          :key="item.id"
          :item="item"
          :query="debouncedQuery"
          :matched-keyword="matchedKeyword(item)"
          :bold-lead="lowStockOnly"
          @open="openItem(item)"
        />
      </div>

      <CataloguePhoneActionBar
        :match-count="visibleItems.length"
        :total-count="totalCount"
        :query="debouncedQuery"
        :filtered="isFiltered"
        @log-shipment="logShipment"
      />
    </template>

    <!-- A1 — laptop 1440 -->
    <template v-else>
      <SBanner v-if="summaryQuery.isError.value" variant="error">
        Could not load the summary figures.
      </SBanner>
      <CatalogueSummaryStrip v-else :summary="summary" @log-shipment="logShipment" />
      <CatalogueToolbar
        v-model:query="query"
        v-model:group-filter="groupFilter"
        :groups="groups"
        :total-count="totalCount"
        :low-stock-count="summary?.items_needing_restock"
        :attention-count="summary?.items_needing_attention"
        :low-stock-only="lowStockOnly"
        :attention-only="attentionOnly"
        @toggle-low-stock="lowStockOnly = !lowStockOnly"
        @toggle-attention="attentionOnly = !attentionOnly"
      />

      <SBanner v-if="loadError" variant="error">
        Could not load the catalogue.
      </SBanner>
      <CatalogueEmptyState
        v-else-if="showEmptyState"
        :kind="emptyKind"
        :query="debouncedQuery.trim()"
        @add-query="addFromQuery"
        @add-item="addItemManually"
        @clear-filters="clearFilters"
      />
      <CatalogueTable
        v-else
        :items="visibleItems"
        :query="debouncedQuery"
        :loading="loading"
        :sort-column="sortColumn"
        :sort-direction="sortDirection"
        @sort="toggleSort"
        @open="openItem"
      />

      <CatalogueFooter
        :total-count="totalCount"
        :group-count="groupCount"
        :sort-column="sortColumn"
        @add-item="addItemManually"
      />
    </template>
  </AppLayout>
</template>

<style scoped>
/* N of M · needing restock, above the rows while the restock filter is on. */
.restock-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px;
  border-bottom: 1px solid var(--color-divider);
}

/* The phone door: the link keeps its metrics, the tap target grows to 48px. */
.restock-line .show-all {
  min-height: var(--hit-min);
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { customerKeys, useCustomers } from '@/api/hooks/customers'
import { SBanner, SText } from '@/components/atoms'
import AppLayout from '@/components/app/AppLayout.vue'
import CustomerFooter from '@/components/customers/CustomerFooter.vue'
import CustomerNewDialog from '@/components/customers/CustomerNewDialog.vue'
import CustomerPhoneEmpty from '@/components/customers/CustomerPhoneEmpty.vue'
import CustomerPhoneFilters from '@/components/customers/CustomerPhoneFilters.vue'
import CustomerPhoneFooter from '@/components/customers/CustomerPhoneFooter.vue'
import CustomerPhoneHeader from '@/components/customers/CustomerPhoneHeader.vue'
import CustomerPhoneRow from '@/components/customers/CustomerPhoneRow.vue'
import CustomerPhoneSkeleton from '@/components/customers/CustomerPhoneSkeleton.vue'
import CustomerTable from '@/components/customers/CustomerTable.vue'
import CustomerToolbar from '@/components/customers/CustomerToolbar.vue'
import { useContactLog } from '@/composables/useContactLog'
import { useCustomerDraft } from '@/composables/useCustomerDraft'
import { useCustomerList } from '@/composables/useCustomerList'
import { useMediaQuery } from '@/composables/useMediaQuery'
import type { ApiCustomer } from '@/types/api'
import {
  CUSTOMER_FILTER_COPY,
  customerFilterDefs,
  DEFAULT_FILTER,
  emptyFilterCopy,
  type LoggedContact,
  type TapKind,
} from '@/types/customers'
import { formatClock } from '@/utils/format'

/**
 * Module 5, block D — the customer list.
 *
 * Below ~900px this is D2, whose job is to find a person; above, D1, whose job
 * is to decide who to call next and record that he did. Each filter's rows are
 * asked of the server in its own order; everyone is read once more for the
 * chip counts and for search.
 */
const isPhone = useMediaQuery('(max-width: 899px)')

const router = useRouter()

const everyoneQuery = useCustomers('everyone')

const filters = computed(() =>
  everyoneQuery.data.value === undefined
    ? [...CUSTOMER_FILTER_COPY]
    : customerFilterDefs(everyoneQuery.data.value),
)

const list = useCustomerList(
  () => filteredQuery.data.value ?? [],
  () => everyoneQuery.data.value ?? [],
  filters,
  { initialFilter: DEFAULT_FILTER },
)

const filteredQuery = useCustomers(() => list.filter.value)

const {
  query,
  debouncedQuery,
  searching,
  filter,
  selectFilter,
  sort,
  toggleSort,
  visibleRows,
  phoneRows,
  logged: loggedHere,
  recordContact,
  footerSummary,
  phoneFooter,
  phoneSectionLabel,
  activeFilter,
} = list

const emptyText = computed(() => emptyFilterCopy(activeFilter.value))

const loadError = computed(() => filteredQuery.isError.value || everyoneQuery.isError.value)

/** `isPending` is "nothing cached yet", so a revalidation never re-skeletons. */
const loading = computed(() =>
  searching.value ? everyoneQuery.isPending.value : filteredQuery.isPending.value,
)

/** The laptop adds an enquiry in a dialog over the list; the phone goes to D3. */
const dialogOpen = ref(false)
const { draft, duplicate, saving, save, reset, checkDuplicate } = useCustomerDraft(
  () => everyoneQuery.data.value ?? [],
)

const saveError = ref('')

function openDialog() {
  reset()
  saveError.value = ''
  dialogOpen.value = true
}

async function submit(thenOpenHouse: boolean) {
  if (saving.value) return
  saveError.value = ''
  let id: number
  try {
    id = await save()
  } catch (error) {
    // The dialog stays open over the draft, so what he typed is kept.
    saveError.value = error instanceof Error ? error.message : 'Could not save her.'
    return
  }
  dialogOpen.value = false
  if (thenOpenHouse) {
    await router.push({ name: 'house-new', params: { id } })
    return
  }
  filteredQuery.refetch()
  everyoneQuery.refetch()
}

function openCustomer(id: number) {
  dialogOpen.value = false
  router.push({ name: 'customer-detail', params: { id } })
}

/** The phone row opens her page, which lists her houses. */
const openFromPhone = (row: ApiCustomer) => openCustomer(row.id)

const newOnPhone = () => router.push({ name: 'customer-new' })

const openReports = () => router.push({ name: 'customer-reports' })

const addFromQuery = () =>
  router.push({ name: 'customer-new', query: { name: debouncedQuery.value.trim() } })

// --- one tap ---------------------------------------------------------------

const contactLog = useContactLog()

/** Queued ones read saved once the queue has sent them. */
const logged = computed(() => {
  const shown = new Map<number, LoggedContact>()
  for (const [id, entry] of loggedHere.value) {
    shown.set(
      id,
      entry.state === 'queued' && !contactLog.pending.value.has(id)
        ? { ...entry, state: contactLog.failed.value.has(id) ? 'failed' : 'saved' }
        : entry,
    )
  }
  return shown
})

const contactError = ref('')

/**
 * A logged row stays in view, in place, until he changes filter, search or
 * sort; only then are the lists read again, so a row that has left the filter
 * leaves it then.
 */
const queryClient = useQueryClient()
watch([filter, debouncedQuery, sort], () => {
  if (loggedHere.value.size === 0) return
  queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
})

async function logContact(row: ApiCustomer, kind: TapKind) {
  contactError.value = ''
  const time = formatClock()
  recordContact(row.id, { time, kind, state: 'saving', status: null, caption: null })
  try {
    const result = await contactLog.log(row.id, kind)
    const after = result?.customer.status ?? null
    recordContact(row.id, {
      time,
      kind,
      state: result ? 'saved' : 'queued',
      status: after,
      caption: row.status === 'dormant' && after !== null && after !== 'dormant' ? 'dormant cleared' : null,
    })
  } catch (error) {
    const next = new Map(loggedHere.value)
    next.delete(row.id)
    loggedHere.value = next
    contactError.value = error instanceof Error ? error.message : 'Could not log the contact.'
  }
}
</script>

<template>
  <!-- The phone frame carries its own header, so the app bar and tabs stay off it. -->
  <AppLayout :chrome="!isPhone">
    <!-- D2 — phone 390 -->
    <template v-if="isPhone">
      <CustomerPhoneHeader v-model:query="query" @new-customer="newOnPhone" />
      <CustomerPhoneFilters
        :filters="filters"
        :active="filter"
        :searching="searching"
        @select="selectFilter"
      />

      <SBanner v-if="loadError" variant="error">
        Could not load the customer list.
      </SBanner>

      <template v-else>
        <SText type="micro" color="micro" class="section-label">{{ phoneSectionLabel }}</SText>

        <CustomerPhoneSkeleton v-if="loading" />
        <CustomerPhoneEmpty
          v-else-if="phoneRows.length === 0 && debouncedQuery.trim()"
          :query="debouncedQuery.trim()"
          @add-query="addFromQuery"
        />
        <CustomerPhoneEmpty v-else-if="phoneRows.length === 0" :message="emptyText" />
        <div v-else>
          <CustomerPhoneRow
            v-for="row in phoneRows"
            :key="row.id"
            :row="row"
            :query="debouncedQuery"
            @open="openFromPhone(row)"
          />
        </div>

        <CustomerPhoneFooter :summary="phoneFooter" />
      </template>
    </template>

    <!-- D1 — laptop 1440 -->
    <template v-else>
      <CustomerToolbar
        v-model:query="query"
        :filters="filters"
        :active="filter"
        :searching="searching"
        @select="selectFilter"
        @new-enquiry="openDialog"
        @reports="openReports"
      />

      <SBanner v-if="loadError" variant="error">
        Could not load the customer list.
      </SBanner>
      <template v-else>
        <SBanner v-if="contactError" variant="error">{{ contactError }}</SBanner>
        <CustomerTable
          :rows="visibleRows"
          :query="debouncedQuery"
          :loading="loading"
          :sort="sort"
          :empty-text="emptyText"
          :logged="logged"
          @sort="toggleSort"
          @open="openCustomer($event.id)"
          @spoke="logContact"
        />

        <CustomerFooter :summary="footerSummary" />
      </template>
    </template>
  </AppLayout>

  <CustomerNewDialog
    v-if="dialogOpen && !isPhone"
    :draft="draft"
    :duplicate="duplicate"
    :saving="saving"
    :error="saveError"
    @save-and-open-house="submit(true)"
    @save="submit(false)"
    @dismiss="dialogOpen = false"
    @open-duplicate="openCustomer"
    @phone-left="checkDuplicate"
  />
</template>

<style scoped>
.section-label {
  padding: 10px 16px 6px;
}
</style>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { anonymiseCustomer, archiveCustomer, updateCustomer } from '@/api/customers'
import {
  customerKeys,
  useContactLogs,
  useCustomer,
  useCustomerHouses,
} from '@/api/hooks/customers'
import { SBanner, STextarea } from '@/components/atoms'
import AppLayout from '@/components/app/AppLayout.vue'
import CustomerAnonymiseDialog from '@/components/customers/CustomerAnonymiseDialog.vue'
import CustomerArchiveDialog from '@/components/customers/CustomerArchiveDialog.vue'
import CustomerContactDialog from '@/components/customers/CustomerContactDialog.vue'
import CustomerContactHistory from '@/components/customers/CustomerContactHistory.vue'
import CustomerDetailIdentity from '@/components/customers/CustomerDetailIdentity.vue'
import CustomerDetailSkeleton from '@/components/customers/CustomerDetailSkeleton.vue'
import CustomerEditDialog from '@/components/customers/CustomerEditDialog.vue'
import CustomerHouseList from '@/components/customers/CustomerHouseList.vue'
import CustomerRemovalBand from '@/components/customers/CustomerRemovalBand.vue'
import { useContactLog } from '@/composables/useContactLog'
import { HEADING_ID, type StatusChange } from '@/types/customerDetail'
import {
  blankContactLogDraft,
  editDraftFrom,
  lastContactPhrase,
  type CustomerEditDraft,
  type LoggedContact,
  type TapKind,
} from '@/types/customers'
import { useSaveReporter } from '@/composables/useSaveState'
import { formatClock, formatShortDate } from '@/utils/format'

/**
 * Module 5, block F — the customer detail screen.
 *
 * Who she is, what was said and when, her houses, and at the bottom the two ways
 * to take her off the system: anonymise and archive. There is no hard delete (invariant 3).
 */
const props = defineProps<{ customerId: number }>()

const router = useRouter()
const queryClient = useQueryClient()

const customerQuery = useCustomer(() => props.customerId)
const historyQuery = useContactLogs(() => props.customerId)
const housesQuery = useCustomerHouses(() => props.customerId)

const record = computed(() => customerQuery.data.value ?? null)

/** `isPending` is "nothing cached yet", so a revalidation never re-skeletons. */
const loading = computed(() => customerQuery.isPending.value || record.value === null)

const save = useSaveReporter()

// --- anonymised ------------------------------------------------------------

const anonymised = computed(() => record.value?.anonymised_at != null)

const anonymisedOn = computed(() =>
  record.value?.anonymised_at ? formatShortDate(record.value.anonymised_at) : '',
)

const notes = computed(() => record.value?.notes ?? '')

// --- contact ---------------------------------------------------------------

const contactLog = useContactLog()

// Anonymising takes her words with it, including any the server refuses after.
watch(
  [anonymised, contactLog.unsaved],
  ([gone]) => {
    if (gone) contactLog.forget(props.customerId)
  },
  { immediate: true },
)

/** The contact logged in this visit. Queued ones read saved once the queue empties. */
const loggedHere = ref<LoggedContact | null>(null)
const logged = computed<LoggedContact | null>(() => {
  const entry = loggedHere.value
  if (!entry || entry.state !== 'queued') return entry
  if (contactLog.pending.value.has(props.customerId)) return entry
  return { ...entry, state: contactLog.failed.value.has(props.customerId) ? 'failed' : 'saved' }
})

const unsaved = computed(() =>
  contactLog.unsaved.value.filter((entry) => entry.customer_id === props.customerId),
)

/** A status change the write reported. The contact log has nowhere to record it. */
const statusChange = ref<StatusChange | null>(null)

const contactError = ref('')

async function logContact(kind: TapKind, note: string | null = null) {
  const current = record.value
  if (!current) return

  contactError.value = ''
  loggedHere.value = { time: formatClock(), kind, state: 'saving', status: null, caption: null }
  try {
    const result = await contactLog.log(current.id, kind, note)
    const after = result?.customer.status ?? null
    const cleared = current.status === 'dormant' && after !== null && after !== 'dormant'
    loggedHere.value = {
      ...loggedHere.value,
      state: result ? 'saved' : 'queued',
      status: after,
      caption: cleared ? 'dormant cleared' : null,
    }
    statusChange.value =
      cleared && after ? { from: current.status, to: after, caption: 'dormant cleared' } : null
  } catch (error) {
    loggedHere.value = null
    contactError.value = error instanceof Error ? error.message : 'Could not log the contact.'
  }
}

/** Logging with a note is the dialog: the note goes with the entry. */
const noteOpen = ref(false)
const noteDraft = reactive(blankContactLogDraft())
const noteSaving = ref(false)
const noteError = ref('')

function openNote() {
  noteDraft.kind = 'call'
  noteDraft.note = ''
  contactError.value = ''
  noteError.value = ''
  noteOpen.value = true
}

// Open until the write lands or queues; a refusal is said in the dialog over the kept text.
async function submitNote() {
  if (noteSaving.value) return
  noteSaving.value = true
  noteError.value = ''
  try {
    await logContact(noteDraft.kind, noteDraft.note.trim() || null)
  } finally {
    noteSaving.value = false
  }
  if (contactError.value) {
    noteError.value = contactError.value
    contactError.value = ''
    return
  }
  noteOpen.value = false
}

function dismissNote() {
  if (!noteSaving.value) noteOpen.value = false
}

// --- her name and her number ------------------------------------------------

const editOpen = ref(false)
const editDraft = reactive<CustomerEditDraft>({ name: '', phone: '', email: '', notes: '' })
const editSaving = ref(false)
const editError = ref('')

let editOpener: HTMLElement | null = null

function openEdit(event: MouseEvent) {
  const current = record.value
  if (!current) return
  Object.assign(editDraft, editDraftFrom(current))
  editError.value = ''
  editOpener = event.currentTarget as HTMLElement | null
  editOpen.value = true
}

function dismissEdit() {
  if (editSaving.value) return
  editOpen.value = false
  nextTick(() => editOpener?.focus())
}

async function submitEdit() {
  const current = record.value
  if (!current || editSaving.value) return

  editSaving.value = true
  editError.value = ''
  save.saving()
  try {
    await updateCustomer(current.id, editDraft)
    editOpen.value = false
    save.saved()
    nextTick(() => editOpener?.focus())
    customerQuery.refetch()
    queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
  } catch (error) {
    editError.value =
      error instanceof Error ? error.message : 'Could not save the change.'
    save.failed()
  } finally {
    editSaving.value = false
  }
}

// --- anonymise -------------------------------------------------------------

const anonymiseOpen = ref(false)
const anonymising = ref(false)
const anonymiseError = ref('')

let opener: HTMLElement | null = null

function openAnonymise(door: HTMLElement) {
  opener = door
  anonymiseError.value = ''
  anonymiseOpen.value = true
}

function closeAnonymise() {
  if (anonymising.value) return
  anonymiseOpen.value = false
  nextTick(() => opener?.focus())
}

/** `POST /customers/{id}/anonymise`. The screen changes only once the server has done it. */
async function runAnonymise() {
  if (anonymising.value) return
  anonymising.value = true
  anonymiseError.value = ''
  try {
    const updated = await anonymiseCustomer(props.customerId)
    queryClient.setQueryData(customerKeys.detail(props.customerId), updated)
    queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
    historyQuery.refetch()
    anonymiseOpen.value = false
    nextTick(() => document.getElementById(HEADING_ID)?.focus())
  } catch (error) {
    anonymiseError.value =
      error instanceof Error ? error.message : 'Could not anonymise her.'
  } finally {
    anonymising.value = false
  }
}

// --- archive ---------------------------------------------------------------

const archiveOpen = ref(false)
const archiving = ref(false)
const archiveError = ref('')

function openArchive(door: HTMLElement) {
  opener = door
  archiveError.value = ''
  archiveOpen.value = true
}

function closeArchive() {
  if (archiving.value) return
  archiveOpen.value = false
  nextTick(() => opener?.focus())
}

/** `DELETE /customers/{id}` stamps `archived_at`; she leaves the working list, so the screen does too. */
async function runArchive() {
  if (archiving.value) return
  archiving.value = true
  archiveError.value = ''
  try {
    await archiveCustomer(props.customerId)
    await queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
    archiveOpen.value = false
    router.push({ name: 'customers' })
  } catch (error) {
    archiveError.value = error instanceof Error ? error.message : 'Could not archive her.'
  } finally {
    archiving.value = false
  }
}

// --- where the screen leads -------------------------------------------------

const openHouse = (houseId: number) =>
  router.push({ name: 'house-detail', params: { id: props.customerId, houseId } })

const newHouse = () => router.push({ name: 'house-new', params: { id: props.customerId } })
</script>

<template>
  <AppLayout>
    <SBanner v-if="customerQuery.isError.value" variant="error" class="failure">
      Could not load this customer.
    </SBanner>

    <template v-else>
      <div class="body">
        <!-- The frame, the skeleton and the band go up together: the two exits
             are the part of this screen that must never arrive late. -->
        <CustomerDetailSkeleton v-if="loading" class="slot-skeleton" />

        <template v-else-if="record">
          <CustomerDetailIdentity
            class="slot-identity"
            :name="record.name"
            :phone="record.phone ?? ''"
            :status="record.status"
            :last-contact-phrase="lastContactPhrase(record)"
            :logged="logged"
            :anonymised="anonymised"
            :anonymous-label="record.name"
            :anonymised-on="anonymisedOn"
            @spoke="logContact"
            @note="openNote"
            @edit="openEdit"
          />
          <SBanner v-if="contactError" variant="error">{{ contactError }}</SBanner>

          <CustomerContactHistory
            class="slot-history"
            :entries="historyQuery.data.value ?? []"
            :change="statusChange"
            :loading="historyQuery.isPending.value"
            :failed="historyQuery.isError.value"
            :unsaved="unsaved"
          />

          <!-- Gone with her name: anonymising clears the contact notes. Shown,
               not edited — the Edit button is where they are corrected. -->
          <div v-if="!anonymised" class="slot-notes">
            <STextarea
              :model-value="notes"
              label="Notes about her"
              :rows="3"
              disabled
            />
          </div>
        </template>

        <CustomerHouseList
          v-if="!loading"
          class="slot-house"
          :houses="housesQuery.data.value ?? []"
          :loading="housesQuery.isPending.value"
          :failed="housesQuery.isError.value"
          @open="openHouse"
          @add="newHouse"
        />
      </div>

      <!-- Not once she has been anonymised: there is nothing left of her to remove. -->
      <CustomerRemovalBand
        v-if="!loading && !anonymised"
        :name="record?.name ?? ''"
        @anonymise="openAnonymise"
        @archive="openArchive"
      />
    </template>
  </AppLayout>

  <CustomerEditDialog
    v-if="editOpen && record"
    :record="record"
    :draft="editDraft"
    :saving="editSaving"
    :error="editError"
    @save="submitEdit"
    @dismiss="dismissEdit"
  />

  <CustomerContactDialog
    v-if="noteOpen && record"
    :row="record"
    :draft="noteDraft"
    :saving="noteSaving"
    :error="noteError"
    @submit="submitNote"
    @dismiss="dismissNote"
  />

  <CustomerAnonymiseDialog
    v-if="anonymiseOpen && record"
    :name="record.name"
    :saving="anonymising"
    :error="anonymiseError"
    @confirm="runAnonymise"
    @dismiss="closeAnonymise"
  />

  <CustomerArchiveDialog
    v-if="archiveOpen && record"
    :name="record.name"
    :saving="archiving"
    :error="archiveError"
    @confirm="runArchive"
    @dismiss="closeArchive"
  />
</template>

<style scoped>
/* The left column is a column of three and the right is the house card, but the
   three are laid out by the body grid rather than by a wrapper — so the phone
   fallback can put the house card between the first and the second without
   re-parenting anything. */
.body {
  display: grid;
  grid-template-columns: 1.7fr 1fr;
  grid-template-areas:
    'identity house'
    'history  house'
    'notes    house';
  align-content: start;
  gap: 28px 32px;
  padding: 28px 32px;
}

.body > * {
  min-width: 0;
}

.slot-identity {
  grid-area: identity;
}

.slot-history {
  grid-area: history;
}

.slot-notes {
  grid-area: notes;
}

.slot-house {
  grid-area: house;
}

/* While it is loading, the one block stands where the reading does. */
.slot-skeleton {
  grid-area: identity;
}

.failure {
  margin: 20px;
}

/*
 * ⚠️ Not designed. Only the 1440 laptop frame exists in the handoff; this is its
 * stacking fallback — identity, house card, history, notes, and below them the
 * two exits with anonymise first. The drawn boxes do not change; what changes is
 * what can be hit, which each component grows to `--hit-min` at this width.
 */
@media (max-width: 899px) {
  .body {
    grid-template-columns: 1fr;
    grid-template-areas:
      'identity'
      'house'
      'history'
      'notes';
    gap: 24px;
    padding: 20px 16px;
  }
}
</style>

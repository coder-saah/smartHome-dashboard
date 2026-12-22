/**
 * Module 5, block D — the customer list.
 *
 * Rows are `ApiCustomer` as served. What is here is the screen's own state
 * (filters, sort, drafts) and the words a served value is read in.
 */

import type { ApiContactKind, ApiCustomer, ApiCustomerStatus } from '@/types/api'
import { formatMonthYear } from '@/utils/format'

export type CustomerStatus = ApiCustomerStatus

/** The filters, in the order the toolbar draws them. */
export const CUSTOMER_FILTERS = ['quoted', 'enquiries', 'customers', 'dormant', 'everyone'] as const

export type CustomerFilterKey = (typeof CUSTOMER_FILTERS)[number]

/** The four the phone draws, in its own order. */
export const PHONE_FILTERS = ['everyone', 'enquiries', 'quoted', 'customers'] as const

/** Both devices land on who to chase, longest silence first (CUS-06). */
export const DEFAULT_FILTER: CustomerFilterKey = 'quoted'

/** A filter with nobody in it, said rather than left blank. */
export const emptyFilterCopy = (def: Pick<CustomerFilterDef, 'phoneLabel'> | null) =>
  def ? `Nobody under "${def.phoneLabel}" right now.` : 'Nobody here right now.'

/** What each filter asks `GET /customers` for. The landing view is the server's own order. */
export const FILTER_QUERY: Record<CustomerFilterKey, Record<string, string>> = {
  quoted: { status: 'quoted', sort: 'last_contact_asc' },
  enquiries: { status: 'enquiry', sort: 'last_contact_asc' },
  customers: { status: 'customer', sort: 'name_asc' },
  dormant: { status: 'dormant', include_dormant: 'true', sort: 'name_asc' },
  everyone: { include_dormant: 'true', sort: 'last_contact_desc' },
}

/** The phone's section label: the order `FILTER_QUERY` asks the server for. */
export const PHONE_ORDER_LABEL: Record<CustomerFilterKey, string> = {
  quoted: 'Longest quiet first',
  enquiries: 'Longest quiet first',
  customers: 'By name',
  dormant: 'By name',
  everyone: 'Most recent contact first',
}

const FILTER_STATUS: Record<CustomerFilterKey, CustomerStatus | null> = {
  quoted: 'quoted',
  enquiries: 'enquiry',
  customers: 'customer',
  dormant: 'dormant',
  everyone: null,
}

/** The two columns that are orderings. */
export type CustomerSortColumn = 'name' | 'quiet'
export type SortDirection = 'asc' | 'desc'

export interface CustomerSort {
  column: CustomerSortColumn
  direction: SortDirection
}

export interface CustomerFilterDef {
  key: CustomerFilterKey
  label: string
  phoneLabel: string
  /** `null` is "not counted yet": labels go up with the frame, counts follow. */
  count: number | null
  defaultSort: CustomerSort
}

/** The three kinds one tap logs. `quote_sent` and `other` are written by other modules. */
export const TAP_KINDS = ['call', 'whatsapp', 'visit'] as const satisfies readonly ApiContactKind[]

export type TapKind = (typeof TAP_KINDS)[number]

/** How each kind reads, on the buttons, the stamp and the history. */
export const CONTACT_KIND_LABEL: Record<ApiContactKind, string> = {
  call: 'Call',
  whatsapp: 'Message',
  visit: 'Visit',
  quote_sent: 'Quote sent',
  other: 'Other',
}

export const CONTACT_KIND_OPTIONS: { label: string; value: TapKind }[] = TAP_KINDS.map(
  (value) => ({ label: CONTACT_KIND_LABEL[value], value }),
)

/** What the note dialog collects. */
export interface ContactLogDraft {
  kind: TapKind
  note: string
}

export const blankContactLogDraft = (): ContactLogDraft => ({ kind: 'call', note: '' })

/** Where a logged contact got to. */
export type ContactWriteState = 'saving' | 'saved' | 'queued' | 'failed'

/** A contact logged in this session, as its row shows it until he leaves. */
export interface LoggedContact {
  /** `14:02` — stamped at the tap. */
  time: string
  kind: ApiContactKind
  state: ContactWriteState
  /** Her status as the write answered it; null until it has. */
  status: CustomerStatus | null
  /** `dormant cleared` when the write brought her back. */
  caption: string | null
}

/** The two fields that carry a person, shared by the new and edit forms. */
export interface CustomerIdentityFields {
  name: string
  phone: string
}

export interface CustomerDraft extends CustomerIdentityFields {
  alt_phone: string
  email: string
  /** How they heard. Free text, offered back from `GET /customers/sources`. */
  source: string
  asked: string
}

export interface CustomerEditDraft extends CustomerIdentityFields {
  email: string
  notes: string
}

export type EditableCustomer = Pick<ApiCustomer, 'name' | 'phone' | 'email' | 'notes'>

export const editDraftFrom = (record: EditableCustomer): CustomerEditDraft => ({
  name: record.name,
  phone: record.phone ?? '',
  email: record.email ?? '',
  notes: record.notes ?? '',
})

export const isEditSaveable = (draft: CustomerEditDraft) => draft.name.trim() !== ''

export const isEditUnchanged = (draft: CustomerEditDraft, record: EditableCustomer) => {
  const same = (typed: string, stored: string | null) => typed.trim() === (stored ?? '')
  return (
    same(draft.name, record.name) &&
    same(draft.phone, record.phone) &&
    same(draft.email, record.email) &&
    same(draft.notes, record.notes)
  )
}

/** Reported against the typed phone. A notice, never a block. */
export interface DuplicateMatch {
  id: number
  name: string
  phone: string
}

export const blankCustomerDraft = (name = ''): CustomerDraft => ({
  name,
  phone: '',
  alt_phone: '',
  email: '',
  source: '',
  asked: '',
})

export const isDraftSaveable = (draft: CustomerDraft) =>
  draft.name.trim() !== '' && draft.phone.trim() !== ''

export const STATUS_BADGE: Record<
  CustomerStatus,
  'category-outlined' | 'quoted' | 'customer' | 'dormant'
> = {
  enquiry: 'category-outlined',
  quoted: 'quoted',
  customer: 'customer',
  dormant: 'dormant',
}

/** Digits only, so `024 551 8830` is found by `0245518830` or `5518`. */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, '')

export const isCustomerFilterKey = (raw: unknown): CustomerFilterKey | null =>
  typeof raw === 'string' && (CUSTOMER_FILTERS as readonly string[]).includes(raw)
    ? (raw as CustomerFilterKey)
    : null

/** The phrase under Stage. */
export function stagePhrase(customer: ApiCustomer): string {
  switch (customer.status) {
    case 'enquiry': {
      const days = Math.max(0, Math.floor((Date.now() - Date.parse(customer.created_at)) / 86_400_000))
      return days === 0 ? 'first contact today' : `first contact ${days} d ago`
    }
    case 'quoted':
      return 'quoted'
    case 'customer':
      return `since ${formatMonthYear(customer.created_at)}`
    case 'dormant':
      return 'dormant'
  }
}

/** The phrase beside her number — `last contact 8 d ago`. */
export function lastContactPhrase(customer: ApiCustomer): string {
  const days = customer.days_since_last_contact
  if (days === null) return 'no contact recorded'
  return days === 0 ? 'last contact today' : `last contact ${days} d ago`
}

/** `52 d`, or `—` for someone never contacted. */
export const quietFor = (customer: ApiCustomer) =>
  customer.days_since_last_contact === null ? '—' : `${customer.days_since_last_contact} d`

// --- filter copy ------------------------------------------------------------

const FILTER_COPY: Record<
  CustomerFilterKey,
  Pick<CustomerFilterDef, 'label' | 'phoneLabel' | 'defaultSort'>
> = {
  quoted: {
    label: 'to chase — quoted',
    phoneLabel: 'quoted',
    defaultSort: { column: 'quiet', direction: 'desc' },
  },
  enquiries: {
    label: 'enquiries',
    phoneLabel: 'enquiries',
    defaultSort: { column: 'quiet', direction: 'desc' },
  },
  customers: {
    label: 'customers',
    phoneLabel: 'customers',
    defaultSort: { column: 'name', direction: 'asc' },
  },
  dormant: {
    label: 'dormant',
    phoneLabel: 'dormant',
    defaultSort: { column: 'name', direction: 'asc' },
  },
  everyone: {
    label: 'everyone',
    phoneLabel: 'everyone',
    defaultSort: { column: 'name', direction: 'asc' },
  },
}

export const CUSTOMER_FILTER_COPY: readonly CustomerFilterDef[] = CUSTOMER_FILTERS.map((key) => ({
  key,
  ...FILTER_COPY[key],
  count: null,
}))

/** The chips with counts, counted over everyone. */
export const customerFilterDefs = (everyone: readonly ApiCustomer[]): CustomerFilterDef[] =>
  CUSTOMER_FILTERS.map((key) => {
    const status = FILTER_STATUS[key]
    return {
      key,
      ...FILTER_COPY[key],
      count: status === null ? everyone.length : everyone.filter((c) => c.status === status).length,
    }
  })

export const dormancyExplainer = (days: number | null) =>
  days === null
    ? 'Dormant is set by the calendar, never by hand'
    : `Dormant is set by the calendar, never by hand — ${days} quiet days after a quote`

/**
 * Display conventions from the handoff. Visual only — no money arithmetic beyond
 * rendering what it is handed.
 *
 * Money arrives as integer pesewas (1 GHS = 100 pesewas) and is divided down
 * here, at the last possible moment, so sums upstream stay in whole units.
 */

import type { ApiMovement, ApiMovementReason } from '@/types/itemApi'
import { formatShipmentRef } from '@/utils/mapper/shipmentMapper'

const TWO_DP = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

const ONE_DP = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/**
 * Day and month are formatted apart on purpose: the convention is `24 Sep`, and
 * an `en-GB` short month spells September `Sept`, which is a character wider in
 * every chip it appears in. `en-US` gives the three-letter form the design uses.
 */
const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric' })
const SHORT_MONTH = new Intl.DateTimeFormat('en-US', { month: 'short' })
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const LONG_MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long' })

/** Money inside a table cell or a phone row — two decimals, no currency mark. */
export const formatMoney = (pesewas: number) => TWO_DP.format(pesewas / 100)

/**
 * Money with the decimals dropped — the phone's `Sell` figure, and only that.
 * It is the number he says out loud in a customer's house, and nobody says the
 * pesewas out loud. Everywhere else money keeps two decimals.
 */
export const formatMoneyWhole = (pesewas: number) => WHOLE.format(pesewas / 100)

/** A summary figure — `GH₵` appears here and in form prefixes, nowhere else. */
export const formatCurrency = (pesewas: number) => `GH₵ ${WHOLE.format(pesewas / 100)}`

/**
 * Grouped, and carrying its pesewas only when it has any — `23,531.10`, but
 * `7,500` when that is what it is.
 *
 * It exists for figures that are **typed back in**, where `formatMoneyWhole`'s
 * rounding would be a quiet lie: a proposed total of 23,531.10 shown as 23,531
 * and accepted at face value records ten pesewas she never knocked off, and
 * reports the gap between the two as `−0`.
 */
export const formatMoneyExact = (pesewas: number) =>
  pesewas % 100 === 0 ? WHOLE.format(pesewas / 100) : TWO_DP.format(pesewas / 100)

/**
 * A total, to the pesewa. `formatCurrency` rounds to whole cedis for a summary
 * figure; a shipment total is money he will reconcile against paper, so it keeps
 * its decimals.
 */
export const formatCedi = (pesewas: number) => `GH₵ ${TWO_DP.format(pesewas / 100)}`

/** The symbol a currency code shows in a header caption or a field prefix. */
export const currencySymbol = (code: string) =>
  ({ USD: '$', CNY: '¥', GHS: 'GH₵' } as Record<string, string>)[code] ?? code

/** A figure in the invoice's own currency — `$ 658.20`. */
export const formatInvoice = (minorUnits: number, code: string) =>
  `${currencySymbol(code)} ${TWO_DP.format(minorUnits / 100)}`

export const formatCount = (value: number) => WHOLE.format(value)

/** Share of a shipment — one decimal, the only percentage that carries one. */
export const formatShare = (percent: number) => `${ONE_DP.format(percent)}%`

/** Basis points as the multiplier he reads it as: 5000 → `1.50`. */
export const formatMarkup = (bps: number) => TWO_DP.format(1 + bps / 10_000)

export const formatLead = (days: number) => `${days} d`

export const formatMargin = (percent: number) => `${percent}%`

/** A margin served in basis points, as a whole percent: 3750 → `38%`. */
export const formatMarginBps = (bps: number) => formatMargin(Math.round(bps / 100))

/** `31` → `JB-031`. Jobs are numbered the shipments' way. */
export const formatJobRef = (id: number) => `JB-${String(id).padStart(3, '0')}`

/** A movement's `reason`, as a word. Also the adjust sheet's option labels. */
export const MOVEMENT_REASON_LABEL: Record<ApiMovementReason, string> = {
  shipment_in: 'Received',
  job_out: 'Used on a job',
  adjustment: 'Adjusted',
  return: 'Returned',
  damage: 'Damaged',
  job_reversal: 'Job reversed',
  miscount: 'Miscounted',
}

/** A negative `shipment_in` is the reversal an undone receive appends. */
export const formatMovementReason = (movement: Pick<ApiMovement, 'reason' | 'quantity_delta'>) =>
  movement.reason === 'shipment_in' && movement.quantity_delta < 0
    ? 'Receive undone'
    : MOVEMENT_REASON_LABEL[movement.reason]

/** What caused a movement — the shipment or job `reference_id` points at — or null. */
export function formatMovementCause(
  movement: Pick<ApiMovement, 'reason' | 'reference_id'>,
): string | null {
  if (movement.reference_id === null) return null
  if (movement.reason === 'shipment_in') return formatShipmentRef(movement.reference_id)
  if (movement.reason === 'job_out' || movement.reason === 'job_reversal') {
    return formatJobRef(movement.reference_id)
  }
  return null
}

/**
 * A dropped pin as it reads on screen — `5.7043, −0.1662`.
 *
 * Four decimals because that is about 11 m, which is the precision a phone's GPS
 * actually has; more would be a claim the device cannot support. The minus is
 * the typographic one (U+2212, not a hyphen): these sit in mono beside the
 * accuracy and the time, and a hyphen reads a third of the width.
 */
const COORD = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
  signDisplay: 'never',
})

const coord = (value: number) => `${value < 0 ? '−' : ''}${COORD.format(value)}`

export const formatCoords = (lat: number, lng: number) => `${coord(lat)}, ${coord(lng)}`

/** How sure the device was — `±8 m`. */
export const formatAccuracy = (metres: number) => `±${WHOLE.format(metres)} m`

/** An ISO date-time as `24 Sep` — chips and captions. */
export const formatShortDate = (iso: string) => {
  const date = new Date(iso)
  return `${SHORT_DAY.format(date)} ${SHORT_MONTH.format(date)}`
}

/**
 * An ISO date-time as `3 days ago` — how long a quote has been sitting with her.
 *
 * The one age in this app counted on the device. The quote **list**'s
 * days-waiting figures stay the server's, because a column of them compared
 * against each other has to be read off one clock; this is a single quote's own
 * header, where the only thing to hand is the timestamp the quote carries, and
 * a date alone would make him do the subtraction.
 */
export function formatDaysAgo(iso: string): string {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))
  if (days === 0) return 'today'
  return `${days} day${days === 1 ? '' : 's'} ago`
}

/** `Wed 30 Sep` — the app bar's date line, which is today's and nothing else. */
export const formatWeekdayDate = (date = new Date()) =>
  `${WEEKDAY.format(date)} ${SHORT_DAY.format(date)} ${SHORT_MONTH.format(date)}`

/**
 * An ISO date-time as `11 October 2026` — the date at the top of the customer's
 * quote. Written out in full because it is the one date a customer reads, and
 * `11 Oct` is a tradesman's shorthand rather than a document's.
 */
export const formatLongDate = (iso: string) => {
  const date = new Date(iso)
  return `${SHORT_DAY.format(date)} ${LONG_MONTH.format(date)} ${date.getFullYear()}`
}

/** An ISO date-time as `Aug 2026` — a month is as precise as "since" gets. */
export const formatMonthYear = (iso: string) => {
  const date = new Date(iso)
  return `${SHORT_MONTH.format(date)} ${date.getFullYear()}`
}

/** A contact's date: `today` for one on the day being read, `24 Sep` otherwise. */
export function formatLogDate(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const today =
    at.getFullYear() === now.getFullYear() &&
    at.getMonth() === now.getMonth() &&
    at.getDate() === now.getDate()
  return today ? 'today' : formatShortDate(iso)
}

/** `14:02`. */
export const formatClock = (date = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(
    date,
  )

/** Splits `text` into matched / unmatched runs for the search highlight. */
export function splitOnMatch(text: string, query: string): { text: string; match: boolean }[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [{ text, match: false }]

  const parts: { text: string; match: boolean }[] = []
  const haystack = text.toLowerCase()
  let cursor = 0

  for (;;) {
    const at = haystack.indexOf(needle, cursor)
    if (at === -1) break
    if (at > cursor) parts.push({ text: text.slice(cursor, at), match: false })
    parts.push({ text: text.slice(at, at + needle.length), match: true })
    cursor = at + needle.length
  }

  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false })
  return parts
}

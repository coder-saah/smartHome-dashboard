/**
 * Module 5, block F — the customer detail screen. Display shapes only; the
 * record is `ApiCustomer` as served.
 */

/** A run of text inside a line, with the one emphasis the handoff draws. */
export interface CopySegment {
  text: string
  /** Weight 600 — a count, or the word the whole line turns on. */
  strong?: boolean
  /** One ink quieter — the aside at the end of a list or a block. */
  quiet?: boolean
}

export type CopyLine = CopySegment[]

/** The exit, as display copy. */
export interface RemovalExit {
  title: string
  subline: string
  goes: CopyLine[]
  stays: CopyLine[]
  /** `Anonymise Ama…` — it ends in an ellipsis because it opens a confirmation. */
  button: string
}

/** A status change seen happening when a contact was written. Drawn dashed. */
export interface StatusChange {
  from: string
  to: string
  caption: string
}

/**
 * The screen's heading. Anonymising replaces the name under him, and focus has
 * to land on the thing that changed.
 */
export const HEADING_ID = 'customer-detail-heading'

/** Her first name, for the button that names what it will do. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'her'

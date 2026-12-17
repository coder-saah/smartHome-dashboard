# Removing locally stored state

As of 30 Nov 2026. Not started — parked until we decide what, if anything, needs to be kept locally.

## Goal

The dashboard should show only server data and keep nothing between screens or reloads. Ten places keep
state locally today. Nothing writes to `localStorage`; everything below is `sessionStorage` (through
`src/utils/storage.ts`) or module-level memory.

The TanStack Query cache stays. It is an in-memory copy of server responses, not a store of its own, and
removing it would bring back duplicate requests. Per-screen status values (`useSaveState.appState`,
`useQuoteList.flash`) hold no data and can stay or move into their components.

## Unsaved work kept across screens

These six change behaviour when removed: unsaved typing no longer survives leaving the screen or a reload.

| Area | File | What it keeps | Where | Effort | What changes when removed |
| --- | --- | --- | --- | --- | --- |
| Shipment builder | `src/composables/useShipmentBuilder.ts` | The whole draft, plus module-level `stash`, `meta`, `lines`, `costs` | memory | Medium | State becomes per screen, hydrated from `GET /shipments/{id}` on every open |
| Quote builder | `src/stores/quoteDrafts.ts`, `src/composables/useQuoteBuilder.ts` | Quote edits as a diff, sent once on submit | memory + session | Largest (787-line builder) | Leaving the quote loses edits unless the screen saves or warns |
| Item edit | `src/stores/itemDrafts.ts`, `src/composables/useItemDetail.ts` | Unsaved item fields and price override | memory + session | Small–medium | Draft becomes local to the screen |
| Visit notes | `src/composables/useVisitNotes.ts` (`unsent`) | Outbox of note changes not yet sent, mainly offline | session | Medium (750 lines) | A reload while offline loses unsent notes |
| Room entry | `src/composables/useRoomEntry.ts` | Half-typed room name, offered back as a resume | session | Small | Resume prompt goes |
| Room type guesses | `src/composables/useHouseRoomsEditor.ts` (`guessStore`) | Which room types the system guessed vs. the user chose | session | Small | Flag lost on reload; move to the server if it matters |

## View settings

Move these into the URL query (for example `?group=lighting`) rather than dropping them. A URL is not
local storage, and it keeps back and reload working. About 5 lines each.

| Screen | File | What it keeps | Session key |
| --- | --- | --- | --- |
| Catalogue | `src/composables/useCatalogueList.ts` | Group filter | `catalogue:group-filter` |
| Customers | `src/composables/useCustomerList.ts` | Filter and search text | `customers:filter`, `customers:query` |
| Quotes | `src/composables/useQuoteList.ts` | Tab and search text | `quotes:tab`, `quotes:query` |

## Cleanup afterwards

- Delete `src/utils/storage.ts` and the `src/stores/` folder once nothing imports them.
- Update `CLAUDE.md`: the "Browser storage goes through `@/utils/storage`" rule and the "local-first
  saving" rule ("The dot, never the spinner") describe the current design and would steer new work back
  to local drafts.

## Open decision: unsaved edits on leaving a screen

With no local drafts, the quote, item and shipment screens need a rule for typing that has not been
saved. Recommended: option 1.

1. **Warn before leaving** ("You have unsaved changes — discard?"). Least work, closest to today.
2. **Save automatically on leaving.** Each screen writes to the server as it closes. For quotes this
   undoes "write only on submit" and needs a server-side quote draft.
3. **Silently discard.** Simplest, but easy to lose work.

## Suggested order

1. Shipment builder: self-contained. Its stale-draft bug (preview changes reverted by the builder's next
   save) was fixed separately: the builder now lets go of a draft once a save lands (`releaseDraft`), so
   only unsaved work is still kept in memory.
2. View settings to the URL, plus the room-entry and room-guess stores: quick wins.
3. Item drafts, using the option chosen above.
4. Quote builder and visit notes last: these change most how the app behaves offline or with a weak
   signal on site.

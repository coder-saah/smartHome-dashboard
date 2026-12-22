/**
 * The wire contract, mirroring `openapi.json` exactly: snake_case keys, money as
 * integer pesewas (1 GHS = 100 pesewas), timestamps as ISO date-time strings.
 *
 * The one hand-written consumer-side copy of the contract. Screens bind to these
 * shapes as they arrive — there is no rename layer — so a backend change lands
 * here and the compiler points at every component it touches.
 */

/** The group an item belongs to, embedded on the item row. */
export interface ApiGroupRef {
  id: number
  name: string
  /** Stable across renames, so it is safe as a filter value and in a URL. */
  slug: string
}

/** `GET /groups` */
export interface ApiGroup {
  id: number
  name: string
  slug: string
  /** Basis points — 6000 = 60%. */
  default_markup_bps: number
  sort_order: number
  archived_at: string | null
  created_at: string
  updated_at: string
}

/**
 * `negative` and `out` are facts about the count and hold for every item; `low`
 * only for an item with a reorder level that is still reordered.
 */
export type ApiStockStatus = 'fine' | 'low' | 'out' | 'negative'

/** `GET /items` */
export interface ApiItem {
  id: number
  /** Null on a stub item. */
  name: string | null
  group_id: number | null
  group: ApiGroupRef | null
  keywords: string[]
  unit: string | null
  supplier_name: string | null
  supplier_url: string | null
  supplier_contact: string | null
  lead_time_days: number | null
  /** Null when no level is set: such an item is never low. */
  reorder_level: number | null
  selling_price_override_pesewas: number | null
  notes: string | null
  image_url: string | null
  /** Derived: quantity-weighted average landed cost, 0 if never received. */
  landed_unit_cost_pesewas: number
  /** Derived: the override if set, else landed cost grown by the group markup. */
  selling_price_pesewas: number
  /** Derived: margin on the selling price, in basis points. Null with no price. */
  margin_bps: number | null
  /** Derived: the sum of every stock movement. */
  stock_on_hand: number
  /** Derived on the server — the one place low, out and below zero are decided. */
  stock_status: ApiStockStatus
  /** Derived: name or group missing, or supplier_url missing while not discontinued. */
  needs_attention: boolean
  /** Set once the item will not be reordered. Still stocked, still priced, still sold. */
  discontinued_at: string | null
  discontinue_reason: string | null
  /** Derived: discontinued and sold through (`stock_on_hand <= 0`). */
  ready_to_archive: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

/** `GET /summary` — the nine dashboard numbers. */
export interface ApiSummary {
  capital_in_stock_pesewas: number
  retail_value_pesewas: number
  units_in_stock: number
  items_needing_restock: number
  /** Null when nothing needs restock, or none of those items has a lead time. */
  longest_restock_lead_days: number | null
  items_needing_attention: number
  items_ready_to_archive: number
  draft_shipment_count: number
  /** Null when no draft has anything to estimate an arrival from. */
  next_draft_eta: string | null
}

// --- shipments --------------------------------------------------------------

export type ApiCurrency = 'USD' | 'CNY' | 'GHS'

/** How shared costs will be spread across lines on receive. */
export type ApiAllocationMethod = 'by_value' | 'per_unit' | 'manual'

export type ApiShipmentStatus = 'draft' | 'received'

/** `GET /shipments` — the header only; lines and costs come with the detail. */
export interface ApiShipment {
  id: number
  supplier_name: string
  ordered_at: string | null
  /** The arrival he was quoted, if he was quoted one. */
  eta_override: string | null
  /** Derived: the override if set, else `ordered_at` plus the longest lead time. */
  eta: string | null
  eta_source: 'override' | 'lead_time' | null
  received_at: string | null
  currency: ApiCurrency
  /** Rate to GHS ×100 — 1650 is 16.50. Recorded only: the pesewas below are GHS. */
  fx_rate_to_ghs: number
  allocation_method: ApiAllocationMethod
  notes: string | null
  status: ApiShipmentStatus
  /** What the lines come to — quantity × unit price, summed. Already GHS. */
  product_value_total_pesewas: number
  /** What the costs he named come to, summed. Already GHS. */
  shared_cost_total_pesewas: number
  created_at: string
  updated_at: string
}

/** A cost he named himself. There are no fixed freight / duty / other fields. */
export interface ApiShipmentCostLine {
  id: number
  shipment_id: number
  label: string
  amount_pesewas: number
}

/** A line of the supplier's invoice. Every figure is already GHS pesewas. */
export interface ApiShipmentLine {
  id: number
  shipment_id: number
  item_id: number
  quantity: number
  unit_price_pesewas: number
  manual_allocation_pesewas: number | null
  /** Derived, and null until the allocation has been worked out. */
  line_product_value_pesewas: number | null
  allocated_shared_cost_pesewas: number | null
  landed_unit_cost_pesewas: number | null
}

/** `GET /shipments/{id}` — the whole document. */
export interface ApiShipmentDetail extends ApiShipment {
  cost_lines: ApiShipmentCostLine[]
  lines: ApiShipmentLine[]
}

/** A preview line also says what its item will sell at once this is received. */
export interface ApiShipmentPreviewLine extends ApiShipmentLine {
  /** The weighted average across lots plus markup, or the item's override. */
  selling_price_pesewas: number
}

/**
 * `POST /shipments/{id}/preview` body: a split he has not saved, laid over the
 * saved one. Omitted, the preview is of what is saved. Nothing is written.
 */
export interface ApiShipmentPreviewRequest {
  allocation_method?: ApiAllocationMethod
  /** Lines left out keep their saved share. */
  line_allocations?: { line_id: number; manual_allocation_pesewas: number }[]
}

/** `POST /shipments/{id}/preview`. `allocation_method` is the one previewed. */
export interface ApiShipmentPreview extends ApiShipment {
  cost_lines: ApiShipmentCostLine[]
  lines: ApiShipmentPreviewLine[]
}

/** `POST /shipments`. */
export interface ApiShipmentCreate {
  supplier_name: string
  ordered_at?: string
  eta_override?: string | null
  currency: ApiCurrency
  fx_rate_to_ghs?: number
  /** Defaults to `by_value`. */
  allocation_method?: ApiAllocationMethod
  notes?: string
  /** Shared costs recorded with the shipment; defaults to none. */
  cost_lines?: { label: string; amount_pesewas: number }[]
  /** Product lines recorded with the shipment, in order; defaults to none. */
  lines?: ApiShipmentLineWrite[]
}

/**
 * `PATCH /shipments/{id}`. `cost_lines` and `lines` each replace their set
 * wholesale; replaced lines come back with new ids. `line_allocations` cannot
 * be sent with `lines` — the split rides on each line there instead.
 */
export interface ApiShipmentUpdate {
  supplier_name?: string
  ordered_at?: string
  eta_override?: string | null
  currency?: ApiCurrency
  fx_rate_to_ghs?: number
  allocation_method?: ApiAllocationMethod
  notes?: string
  cost_lines?: { label: string; amount_pesewas: number }[]
  /** The manual split for the lines named; lines left out keep theirs. */
  line_allocations?: { line_id: number; manual_allocation_pesewas: number }[]
  lines?: ApiShipmentLineWrite[]
}

/**
 * One entry of `lines` on `POST /shipments` or `PATCH /shipments/{id}`. A line
 * needs the item, the count and the price.
 */
export interface ApiShipmentLineWrite {
  item_id: number
  quantity: number
  unit_price_pesewas: number
  manual_allocation_pesewas?: number
}

/**
 * `POST /items` — every field optional, so a name alone creates a stub item.
 * Unlike `PATCH`, nothing here is a *clear*: a field left out is one he has not
 * filled in.
 */
export interface ApiItemCreate {
  name?: string
  group_id?: number
  keywords?: string[]
  unit?: string
  supplier_name?: string
  supplier_url?: string
  supplier_contact?: string
  /** At most 1000 on the wire. */
  lead_time_days?: number
  /** Left out or null: no level, so the item is never low. */
  reorder_level?: number | null
  /** A fixed price that beats the group markup, in integer pesewas. */
  selling_price_override_pesewas?: number | null
  notes?: string
  image_url?: string
}

// --- customers --------------------------------------------------------------

/** The four words, in these spellings. */
export type ApiCustomerStatus = 'enquiry' | 'quoted' | 'customer' | 'dormant'

/** `GET /customers`, `GET /customers/{id}`, and what a create or a contact answers with. */
export interface ApiCustomer {
  id: number
  /** A placeholder once anonymised. */
  name: string
  phone: string | null
  alt_phone: string | null
  email: string | null
  /**
   * The *effective* status. `dormant` is derived on read from
   * `stored_status = quoted` plus a stale `last_contact_at`, which is why
   * logging any contact clears it with no write to this field.
   */
  status: ApiCustomerStatus
  /** The status actually on the row. Never `dormant`. */
  stored_status: ApiCustomerStatus
  /** The latest contact-log entry's `occurred_at`. Derived, never writable. */
  last_contact_at: string | null
  /** Whole days since `last_contact_at`; null when never contacted. */
  days_since_last_contact: number | null
  source: string | null
  notes: string | null
  anonymised_at: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
}

/** `POST /customers`. Only `name` is required; `dormant` is rejected. */
export interface ApiCustomerCreate {
  name: string
  phone?: string | null
  alt_phone?: string | null
  email?: string | null
  status?: Exclude<ApiCustomerStatus, 'dormant'>
  source?: string | null
  notes?: string | null
}

/**
 * `PATCH /customers/{id}`. Partial: an omitted field is left untouched and an
 * explicit `null` clears a nullable one — which is the difference between "I am
 * not editing her number" and "she has no number".
 *
 * `status` is accepted here but deliberately absent below: block F's edit form
 * is name and phone, and `dormant` would be rejected anyway, being derived.
 * **An anonymised customer cannot be edited at all.**
 */
export interface ApiCustomerUpdate {
  name?: string
  phone?: string | null
  alt_phone?: string | null
  email?: string | null
  source?: string | null
  notes?: string | null
}

export type ApiContactKind = 'call' | 'whatsapp' | 'visit' | 'quote_sent' | 'other'

/** An entry of `GET /customers/{id}/contact-logs`. */
export interface ApiContactLogEntry {
  id: number
  customer_id: number
  kind: ApiContactKind
  note: string | null
  occurred_at: string
}

/** `POST /customers/{id}/contact` — the customer comes back already moved. */
export interface ApiContactResult {
  entry: ApiContactLogEntry
  customer: ApiCustomer
}

/**
 * Structured because it is quotable: no internet means a router, an extender and
 * sometimes a subscription, and that is money on a quote.
 */
export type ApiInternetQuality = 'reliable' | 'weak' | 'none' | 'unknown'

/**
 * An item of `GET /customers/{id}/houses`.
 *
 * Note what is **not** here: no room count, no device count, no fault count.
 * Those live behind `GET /houses/{id}/composition` and
 * `GET /houses/{id}/installed-devices`, one call per house.
 *
 * Note also what is here and must never reach the customer screen —
 * `address_text`, `landmark_directions`, `gps_lat`, `gps_lng`, `access_notes`.
 * Those belong inside the house, and block F says so on the screen itself.
 */
export interface ApiHouse {
  id: number
  customer_id: number
  /** Short name, e.g. "Spintex house". */
  label: string | null
  address_text: string | null
  landmark_directions: string | null
  gps_lat: number | null
  gps_lng: number | null
  access_notes: string | null
  /** Whether the wall boxes have a neutral wire — the expensive thing to learn. */
  wiring_notes: string | null
  internet_quality: ApiInternetQuality
  internet_notes: string | null
  notes: string | null
  /** Soft-delete timestamp. */
  archived_at: string | null
  created_at: string
  updated_at: string
}

/**
 * `POST /customers/{id}/houses`. Nothing is required — "a house is its own
 * record pointing at a customer", and what is known about it on the day it is
 * created is whatever the visit turned up.
 */
export interface ApiHouseCreate {
  label?: string | null
  address_text?: string | null
  landmark_directions?: string | null
  gps_lat?: number | null
  gps_lng?: number | null
  access_notes?: string | null
  wiring_notes?: string | null
  internet_quality?: ApiInternetQuality
  internet_notes?: string | null
  notes?: string | null
}

/**
 * `PATCH /houses/{id}`. Every field optional; omitted fields are left untouched,
 * which is what lets a screen with no save button send only what changed.
 */
export interface ApiHouseUpdate {
  label?: string | null
  address_text?: string | null
  landmark_directions?: string | null
  gps_lat?: number | null
  gps_lng?: number | null
  access_notes?: string | null
  wiring_notes?: string | null
  internet_quality?: ApiInternetQuality
  internet_notes?: string | null
  notes?: string | null
}

/**
 * The space a room counts as, for package expansion.
 *
 * Closed, and **not nullable**: every room has one. `whole_house` exists in the
 * packages module and is deliberately absent here — the API rejects it on a
 * room with a 400, because it is a pseudo-space every house has exactly one of
 * and never a room.
 */
export type ApiSpaceSlug =
  | 'bedroom'
  | 'living_room'
  | 'kitchen'
  | 'bathroom'
  | 'outdoor'
  | 'corridor'

/** An item of `GET /houses/{id}/rooms`, in `sort_order`. */
export interface ApiRoom {
  id: number
  house_id: number
  /** Rooms are named, not counted — `Master`, `Kids room`, `Back bedroom`. */
  name: string
  space_slug: ApiSpaceSlug
  /** Ascending display order, 0 first. */
  sort_order: number
  archived_at: string | null
  created_at: string
  updated_at: string
}

/** `PATCH /rooms/{id}`. */
export interface ApiRoomUpdate {
  name?: string
  space_slug?: ApiSpaceSlug
  sort_order?: number
}

/** One device record from `GET /houses/{id}/installed-devices`. */
export interface ApiInstalledDevice {
  id: number
  house_id: number
  /** Null for whole-house equipment — the hub, the router, the door lock. */
  room_id: number | null
  item_id: number
  item_name: string | null
  /** Per item per room; individual units are not tracked. */
  quantity: number
  status: 'active' | 'removed' | 'faulty'
  installed_at: string | null
  removed_at: string | null
  job_id: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

/**
 * One item in one room of `GET /houses/{id}/installed-devices`. `active` counts
 * the working units and `on_wall` the working and faulty together; `rows` are
 * the records behind the line, whose ids every write uses.
 */
export interface ApiInstalledLine {
  item_id: number
  item_name: string | null
  active: number
  faulty: number
  removed: number
  on_wall: number
  /** The latest `removed_at` among its rows. */
  removed_at: string | null
  rows: ApiInstalledDevice[]
}

/**
 * `GET /houses/{id}/installed-devices` — rooms that hold something, in
 * `sort_order`, with the whole-house group (`room: null`) last.
 */
export interface ApiInstalledGroup {
  room: {
    id: number
    name: string
    space_slug: ApiSpaceSlug
    archived_at: string | null
  } | null
  items: ApiInstalledLine[]
}

/** `GET` and `PATCH /settings/dormancy`. */
export interface ApiDormancySettings {
  dormant_after_days: number
  /** The shipped default (30), for a "reset" affordance. */
  default_dormant_after_days: number
}

/** An entry of `GET /customers/sources` and `POST /customers/sources/merge`, most-used first. */
export interface ApiCustomerSource {
  source: string
  people: number
  became_customers: number
}

/** The error envelope every route shares. */
export interface ApiError {
  statusCode: number
  error: string
  message: string
  /** Present on validation failures (400). */
  details?: { path: string; message: string }[]
}

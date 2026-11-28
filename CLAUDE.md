# Smart Home Ops Dashboard

Vue 3 + TypeScript + Tailwind CSS v4 + Vite.

## Design system

This project uses the **Console design system** (cool-toned instrument-panel aesthetic).
All UI work must use the components and tokens defined below — never reach for raw HTML
with inline styles or arbitrary values when a design system primitive exists.

### Atoms — always prefer these over raw HTML

| Component | Import path | Use for |
|---|---|---|
| `<SText>` | `@/components/atoms/SText.vue` | All text — headings, body, labels, micro, money |
| `<SButton>` | `@/components/atoms/SButton.vue` | Every interactive button |
| `<SBadge>` | `@/components/atoms/SBadge.vue` | Chips, state flags, category labels |
| `<SInput>` | `@/components/atoms/SInput.vue` | Text inputs, prefixed inputs, derived/read-only fields |
| `<STextarea>` | `@/components/atoms/STextarea.vue` | Prose — notes, reasons, anything that wraps |
| `<SSelect>` | `@/components/atoms/SSelect.vue` | Fixed-option dropdowns |
| `<SCombobox>` | `@/components/atoms/SCombobox.vue` | Searchable dropdowns, free-text entry |
| `<STagInput>` | `@/components/atoms/STagInput.vue` | A field whose value is a list of short words — keywords |
| `<SDate>` | `@/components/atoms/SDate.vue` | Any date the user picks — order date, expected arrival |
| `<SSegmented>` | `@/components/atoms/SSegmented.vue` | 2–3 option toggle controls (e.g. Grouped / Itemised) |
| `<SFilterChip>` | `@/components/atoms/SFilterChip.vue` | Toggleable filter chips (low stock, needs attention, group) |
| `<SToggle>` | `@/components/atoms/SToggle.vue` | Boolean on/off switches |
| `<SCheckbox>` | `@/components/atoms/SCheckbox.vue` | Boolean checkboxes |
| `<SCard>` | `@/components/atoms/SCard.vue` | Record cards, figure cards, attention cards |

### SText type scale

```vue
<SText type="display" as="h1">Smart Home Ops</SText>   <!-- Space Grotesk 600 32px -->
<SText type="title">Catalogue items</SText>             <!-- Space Grotesk 600 22px -->
<SText type="heading">Lighting package</SText>          <!-- Space Grotesk 600 18px -->
<SText type="body">Body copy here.</SText>              <!-- IBM Plex Sans 400 15px -->
<SText type="ui">Save draft</SText>                     <!-- IBM Plex Sans 500 14px -->
<SText type="meta">Last updated 3 days ago</SText>      <!-- IBM Plex Sans 400 13px -->
<SText type="label">Unit price</SText>                  <!-- IBM Plex Sans 500 12px -->
<SText type="micro">catalogue · lighting</SText>        <!-- IBM Plex Mono 400 10px UC -->
<SText type="money-lg" color="action">GH₵ 14,820</SText> <!-- IBM Plex Mono 500 30px -->
<SText type="money">GH₵ 480.00</SText>                 <!-- IBM Plex Mono 400 13px -->
```

Denser roles the list screens need. Reach for these rather than inventing a one-off class:

```vue
<SText type="screen-title">Catalogue</SText>            <!-- Space Grotesk 600 17px — phone header -->
<SText type="app-title">Smart Home Ops</SText>          <!-- Space Grotesk 600 15px — app-bar wordmark -->
<SText type="list-title">Tuya switch, 2 gang</SText>    <!-- IBM Plex Sans 500 15px — phone row name -->
<SText type="tab">Shipments</SText>                     <!-- IBM Plex Sans 500 13px — tab bar -->
<SText type="caption">at landed cost · 187 units</SText><!-- IBM Plex Sans 400 12px -->
<SText type="column-header">Stock</SText>               <!-- Mono 10px UC .10em — table headers -->
<SText type="figure">GH₵ 21,304</SText>                 <!-- Mono 500 24px — summary strip -->
<SText type="list-figure">373.00</SText>                <!-- Mono 500 16px — phone row price -->
<SText type="list-meta">12 in stock · 14 d</SText>      <!-- Mono 400 12px — phone meta line -->
<SText type="cell-meta">14 d</SText>                    <!-- Mono 400 11px — Group/Lead cells, footers -->
```

`micro` is 10px uppercase at `.14em`; `column-header` is the same size at `.10em`.

Roles the shipment builder added. The four Space Grotesk ones are one scale — a frame,
a surface that opens over it, a dialog, a pane inside one:

```vue
<SText type="sheet-title">What the freight did to each item</SText>  <!-- Space Grotesk 600 26px, -0.01em -->
<SText type="frame-title">Shipment SH-015</SText>       <!-- Space Grotesk 600 20px — a frame's header bar -->
<SText type="dialog-title">Receive SH-015?</SText>      <!-- Space Grotesk 600 19px -->
<SText type="pane-title">Invoice lines</SText>          <!-- Space Grotesk 600 16px — a pane header -->
<SText type="cell">Tuya switch, 2 gang</SText>          <!-- IBM Plex Sans 400 14px — laptop table row -->
<SText type="row-meta">Cameras — took the container</SText> <!-- Sans 400 13px, no leading -->
<SText type="hint">prices as invoiced, in USD</SText>   <!-- Mono 10px, no tracking, micro ink -->
<SText type="total">GH₵ 11,287.68</SText>               <!-- Mono 500 22px — the figure a block is about -->
<SText type="count">+70</SText>                         <!-- Mono 400 14px — a figure inside prose -->
<SText type="cell-prompt" color="risk">pick a group</SText> <!-- Mono 500 14px — an in-cell control -->
<SText type="ref">SH-015</SText>                        <!-- Mono 500 13px — a document number -->
```

`cell` and `row-meta` declare no `line-height`, so a table row keeps the height its own
padding gives it; `meta` is `row-meta` with 1.5 leading, for prose that wraps.

Block types (`display`, `title`, `heading`, `screen-title`, `body`, `list-title`, `meta`, `label`,
`caption`) render as `<p>` by default. The rest render as `<span>`.
Override with `as="h1"`, `as="label"`, etc. for correct semantics.

### SText color prop

Only pass `color` when deviating from the type role's default.

| Value | Token | Use |
|---|---|---|
| `fg` | `--color-fg` | Primary text (default for most roles) |
| `fg-2` | `--color-fg-2` | Labels, meta (default for `label`, `meta`, `micro`) |
| `fg-2-soft` | `--color-fg-2-soft` | One step quieter than `fg-2` — inactive tabs, captions, Group/Lead cells, footers |
| `micro` | `--color-micro` | Micro labels, the `/ 6` denominator |
| `fg-3` | `--color-fg-3` | Disabled, placeholder |
| `action` | `--color-action` | Selected values, links, money highlights |
| `risk` | `--color-risk` | Warnings, low stock, errors |
| `inverse` | `--color-inverse` | Text on dark backgrounds |
| `muted-dark` | `--color-muted-dark` | Text on the dark nav header |

### SButton variants & sizes

```vue
<SButton>Accept quote</SButton>                          <!-- primary, md -->
<SButton variant="secondary">Save draft</SButton>
<SButton variant="secondary-risk">Archive</SButton>       <!-- secondary door, risk ink -->
<SButton variant="ghost">Cancel</SButton>
<SButton variant="destructive">Archive item</SButton>
<SButton :disabled="true">Send</SButton>
<SButton size="lg">On-site action</SButton>             <!-- 48px — phone door, 14px label -->
<SButton size="sm">Inline action</SButton>              <!-- 32px -->
<SButton variant="create" size="md">+ create "smoke" inline</SButton> <!-- mono 12px, action on surface -->
<SButton variant="phrase" size="md">+ dog</SButton>      <!-- types its words into the field above -->
```

Sizes carry their door: `md` is 44px / 15px (laptop primary), `lg` is 48px / 14px and
horizontally compact so it still shares a 390px action bar. Both use `rounded-md`.

**There are three sizes and that is the set.** A handoff that draws a 40px or 46px button
gets the nearest of these, not a fourth size: the shipment builder's header and action-bar
buttons are `lg`, its primaries are `md`. Consequence to expect — a 14px button comes out
6–8px taller than drawn, and every label reads at weight 500 rather than 600.

`variant="secondary-risk"` is a **reversible** removal — Archive. Same box as `secondary`, with
the ink saying what it costs, and the ink holds through hover because the warning is what the
button is rather than a reaction to being approached. `destructive`'s solid risk fill is for the
act that cannot be undone; hiding a record whose movements are all kept is not that act.

`variant="create"` is the inline-create chip beside a combobox — mono, because what it
creates is the query quoted back, and action-blue because creating is the affordance. At
`size="md"` it stands 44px, flush with the combobox it sits beside.

`variant="phrase"` is a word that **types itself into the field above it** — mono because
what it inserts is the literal text, and at the field's own quiet ink because it is a
shortcut for typing rather than a second thing to do. It carries its own box whatever door
it is given (`rounded-chip`, `0 12px`), so `size` sets only the height: `md` for the phone's
44px thumb, `sm` for the laptop's inline chip. Reaching for it firms the border to
`--color-fg-3` as reaching for a field does, and pressing fills it to `--color-surface`,
because on a phone the finger covers the chip. Pair it with `STextarea`'s `insert()`.

**A phrase chip sets no flag and fills no structured field.** If a chip would mean something
on the record, it is not a phrase chip — it is a `SFilterChip`, a `SSelect`, or a segmented
control. A chip that looked selectable would promise a column that does not exist.

### SBadge variants

```vue
<SBadge variant="category-dark">lighting</SBadge>
<SBadge variant="category-mid">switching</SBadge>
<SBadge variant="category-outlined">e27</SBadge>
<SBadge variant="derived">derived price</SBadge>
<SBadge variant="overridden">overridden</SBadge>
<SBadge variant="low-stock">low stock · 2</SBadge>
<SBadge variant="incomplete">incomplete</SBadge>
<SBadge variant="accepted">accepted</SBadge>
<SBadge variant="archived">archived</SBadge>
<SBadge variant="source-to-order">source to order</SBadge>
<SBadge variant="nav-risk">3</SBadge>
<SBadge variant="draft" size="state">draft · arrives 24 Sep</SBadge>
<SBadge variant="received" size="state">received 12 Aug</SBadge>
<SBadge variant="neutral" size="state">3 costs down</SBadge>
<SBadge variant="missing" size="state">no group</SBadge>
<SBadge variant="outcome-accepted" size="inline">accepted 6 Oct</SBadge>
<SBadge variant="outcome-declined" size="inline">declined 8 Oct</SBadge>
```

`outcome-accepted` / `outcome-declined` are **what she said**, on a quote she has answered.
They are the one pair where the *outline* carries the meaning: both outcomes are settled, so
neither may be dashed, and a fill would make one of them shout across a column of the other.
Accepted takes the action hue because it leads somewhere — its job is one tap on; declined is
quiet, because it is recorded and there is nothing to do about it. Visually they are
`overridden` and `category-outlined`; they are their own variants because they mean something
unrelated to a price override or a category, and sharing a class would mean a later change to
one silently restyled the other.

`size="state"` is the sentence-shaped chip at 11px (`5px 9px`, `rounded-chip`, no tracking),
for a chip that says a state or a count rather than labelling a category. `draft` is dashed
`--color-fg-3` on nothing; `received` is a solid `--color-line` fill with no border at all.
Keep the two vocabularies apart: **dashed means not-yet, solid means committed.** `missing` is the
loud not-yet — dashed in risk, for a blank that is holding something up (`no group`). That closes
the vocabulary's one open corner: `draft` is the quiet not-yet, `incomplete` the solid-bordered
problem, `missing` the not-yet that costs something.

`size="row"` is the in-row flag chip — lowercase, untracked, `3px 6px`, `rounded-flag`. Use it
for flags that state a problem in words inside a table row:

```vue
<SBadge variant="low-stock" size="row">reorder</SBadge>
<SBadge variant="incomplete" size="row">no supplier link</SBadge>
<SBadge variant="overridden" size="row">price overridden</SBadge>
```

### SFilterChip

Emphasis is fixed per chip and marks severity, not selection; selection is the ring.

```vue
<SFilterChip variant="risk-filled" :selected="lowStockOnly">low stock · 4</SFilterChip>
<SFilterChip variant="risk-outlined" :selected="attentionOnly">needs attention · 2</SFilterChip>
<SFilterChip variant="neutral-outlined" size="phone">All groups ▾</SFilterChip>
```

`size="phone"` keeps the drawn box at the reference metrics and stretches the tap target to 48px.

### SSegmented

Two variants, and the difference is what the choice *means*.

`variant="track"` (the default) is a padded rail with a lifted tile riding in it — two or
three options, where the choice is a **view** of the same thing. `size="lg"` is the
allocation-basis door: an 8px track with no gap, 9px/14px segments, and a selection that
weighs 600 and lifts by `shadow-elev-0`. The selection settles in 150ms on background and
shadow — it is not a pill that slides. Hovering an unselected segment brings its label to
full ink and moves nothing.

`variant="joined"` is one box ruled into equal columns with the selection filled in `--fg` —
a fixed set of values where the choice is a **fact about the record**. It stretches to its
container, so four segments share a 390px screen. Segments carry a 1px `--divider` left
border; the selection carries none, so its fill runs to the edge of its own column. Hovering
an unselected one lights the whole column (`--surface`), because on a joined control a label
alone is too quiet an answer to a reach.

```vue
<SSegmented v-model="draft.internet" :options="INTERNET_SEGMENTS" variant="joined" size="lg" />
<SSegmented v-model="tab" :options="QUOTE_TABS" size="phone" />   <!-- track, 44px, full width -->
```

On `track` there is a third size, `phone`: a full-width rail of 44px segments at 14px, for a
control that is the **screen's** navigation rather than something inside it — the quote list's
Waiting / Drafts / Answered. It is the one place a track stretches; everywhere else a track
sits at its labels' width. An option may also carry a `count`, rendered mono beside the label
(`Waiting 7`), because every number in this system is mono and the figure is the tab's own
business — a tab saying `Waiting` while a count sat elsewhere would make him look twice.

Under `joined` the two sizes are the two devices, as everywhere else in this system: `md` is
the laptop's 40px row at 13px, `lg` the 48px phone door at 14px. **Do not use the track's
lifted tile for a stored value, or the joined fill for a view** — the track says "showing
this one", the fill says "it is this one". `disabled` makes either inert for a read-only view.

### SInput / SSelect / SCombobox

`variant="on-dark"` for a field on the dark app bar; `size="lg"` for the 48px phone door;
`variant="chip"` on SSelect for a chip-sized dropdown. Pass `ariaLabel` whenever there is no
visible `label` — a `label` is tied to its control with `for`/`id`, so it names the field to
a screen reader as well as to the eye.

```vue
<SInput label="Order date" size="field" mono />              <!-- meta strip: 11px/12px, 14px -->
<SInput label="Rate you actually got" size="field" mono align="right" prefix="1 USD =" />
<SInput size="row" dashed placeholder="Name a cost…" />      <!-- in-table label field -->
<SInput size="cell" variant="flat" />                        <!-- a cell's words, editable -->
<SInput size="row-figure" dashed mono align="right" placeholder="0.00" />
<SInput size="split" variant="accent" mono align="right" suffix="%" />  <!-- the 92px override -->
<SInput variant="flat" mono align="right" ariaLabel="Quantity" />       <!-- a figure in a row -->
```

- `mono` makes a field a figure — mono and tabular. `align="right"` for anything read by column.
- `dashed` is a blank row that is not a row yet: it keeps its dashes **until it holds a value**,
  then goes solid on its own.
- `variant="flat"` draws no box until you reach for it, so a table of editable figures still
  reads as figures. Put `min-width: 0` on the grid items of any row holding one, or the field's
  intrinsic width widens the column and the row stops lining up under the head.
- `size="cell"` is `flat`'s counterpart for words: the metrics of `SText type="cell"`, so a
  column of editable names reads as the names it is and the row keeps the height it had as
  text. Flat alone sets a figure's metrics — pass `size="cell"` alongside it for a name.
- `variant="accent"` carries the action border at rest — a value he decided rather than was given.
- `prefix` is a fact about the field and is fenced off by a border; `suffix` is part of the
  value's reading and is not.
- `enterKeyHint` is what the phone writes on its return key. A field that stays open and
  takes another value sets `next` — block B names a room, returns, and names the next one,
  and a keyboard saying `done` would promise a close that never comes.

### STextarea

The one field that holds prose rather than a value. It labels, focuses, errors and
captions exactly as `SInput` does — same label metrics, same 1px action border plus 2px
outline, same hover firming to `--color-fg-3` — so there is nothing new to learn at it.
It takes `label` / `placeholder` / `rows` / `size` / `labelSize` / `error` / `errorMessage` /
`caption` / `required` / `disabled` / `ariaLabel`, and exposes `focus()` and `insert()`.

```vue
<STextarea v-model="meta.notes" :rows="3" placeholder="Shorted 3 units — credit promised." />
<STextarea v-model="draft.directions" size="phone" label-size="md" :rows="4" />  <!-- phone door -->
```

**One look, and no variants.** A paragraph is a paragraph; a second set of metrics for it
would be a distinction with nothing behind it. It has no `mono`, no `prefix`, no `flat` —
a figure is never prose, and prose never sits in a table row. Text is 14px at 1.6 leading
(the fields that hold values declare no leading; prose that wraps takes it). It resizes
vertically only — widening it would break the frame it sits in.

The one distinction with something behind it is the device. `size="phone"` is 16px at 1.5
leading with 12px padding and no resize handle — 16px because anything smaller zooms the
page on iOS focus, which is the same reason `SInput` carries a `phone` size, and no handle
because a thumb has nothing to drag one with. `labelSize` works exactly as it does on
`SInput`: `sm` (12px) by default, `md` (13px) for a form's principal field, and under
`size="phone"` an `sm` label takes the quieter ink to say it is optional.

`insert(text)` types words in at the caret, over any selection, leaving focus in the field —
the one way anything but the keyboard may put text here. It exists for the phrase chip
(`SButton variant="phrase"`) and writes into the prose and nothing else: there is no flag
behind it. With no caret it appends instead, joined the way the sentence before it ended.

### STagInput

The field whose value is a list rather than a value. It labels, hovers and focuses exactly as
`SInput` does — it is a field — but its value is committed in front of him, chip by chip, instead
of sitting in a box waiting to be read back. The chips are `SBadge variant="neutral" size="state"`:
solid, because a keyword is his. The entry at the end is mono at chip size, so a word looks the
same while it is typed as it will once it is a chip.

```vue
<STagInput v-model="draft.keywords" label="Keywords" />
<STagInput :model-value="item.keywords" readonly ariaLabel="Keywords" />  <!-- the phone's posture -->
```

- **Enter or comma commits**; blurring with a word half-typed commits it too — leaving is not
  discarding. Escape clears what is half-typed and stays in the field, as `SCombobox` does.
- **Backspace in an empty entry arms the last chip; a second Backspace takes it.** Nothing goes on
  the first press, and the armed chip shows the ring — this system's one selection signal.
- `readonly` drops the `×` and the entry and takes the box away with them: the words, with nothing
  to suggest they can be changed here.
- `size="lg"` is the phone door. The chips keep their size — a keyword is the same word on either
  device — so the room goes into the box around them.
- The `×` is **out of the tab order**: the field is one tab stop, and Backspace is the keyboard
  path. Its touch target grows around the mark and stops at half the chip gap; a 48px one would
  force the chips 48px apart, and a chip list is drawn at 6px.

### SDate

A date is picked, never typed as prose. `SDate` is SInput with the browser's date
control inside it, so it takes the same `label` / `size` / `error` / `required` / `disabled`
props and focuses the same way. Its value is **ISO — `2026-09-03`** — which is what a date
control speaks and what the API wants; it is mono without being asked, because a date is a
figure. Empty, the browser's own `dd/mm/yyyy` reads as placeholder ink.

```vue
<SDate label="Order date" size="field" v-model="meta.orderDate" />
```

SCombobox: `size="row"` is the 44px inline-create row; `hint` is mono micro inside the field
(`no match in 209 items`) and suppresses the dropdown's own "No matches"; `hideChevron` for a
field that is a row rather than a picker; `createOnEnter` makes Enter-with-no-match create
without adding a second create row to the list; `@update:query` hands the typed text to the
screen, and `focus()` / `clear()` are exposed so a flow can put the caret where it belongs.
**Escape clears the query and stays in the field** — it never exits the row.

### SCard variants

```vue
<SCard variant="record" microLabel="catalogue" title="Philips Hue BR30" body="…" />
<SCard variant="figure" microLabel="Month to date" figure="GH₵ 14,820" figureCaption="↑ vs last month" />
<SCard variant="attention" microLabel="low stock" title="Smart Switch · 2 left" body="…" />
```

### Design tokens (Tailwind utilities)

All tokens are in `src/style.css` under `@theme` and available as Tailwind utilities.

**Colors** → `bg-*`, `text-*`, `border-*`:
`bg`, `surface`, `line`, `divider`, `fg`, `fg-2`, `fg-2-soft`, `fg-3`, `micro`, `action`, `action-hover`, `risk`, `risk-hover`, `inverse`, `muted-dark`, `chrome`

On the dark phone header a 0.55 ink disappears into a 0.21 ground, so both accents have a
lifted counterpart there and only there: `action-on-dark` (the focus ring, the saved dot) and
`risk-on-dark` (the no-signal dot and line). Still one action colour and one risk colour —
one hue at two grounds, the way `fg-2` / `fg-2-soft` / `micro` are one quiet ink at three.

The quiet inks run `fg-2` (0.40) → `fg-2-soft` (0.45) → `micro` (0.50) → `fg-3` (0.58).
`fg-2-soft` is inactive tabs, summary captions, the Group and Lead cells, and footers.
`micro` is micro labels and the `/ 6` denominator in a low-stock count.

**Row backgrounds** → `bg-row-hover`, `bg-row-hover-risk` (hover on a risk-tinted row),
`bg-row-hover-action` (hover on an action-tinted row), `bg-row-risk-tint` (low stock),
`bg-row-action-tint` (new / selected). A tinted row **keeps its tint and darkens** on hover;
it never falls back to the neutral hover.

**Other surfaces** → `bg-match-highlight` (search match), `bg-field-dark` +
`border-field-dark-line` (an input sitting on the dark app bar), `bg-scrim` (behind a modal).

**Fonts** → `font-display`, `font-sans`, `font-mono`

**Radius** → `rounded-flag` (5px — in-row flag chips), `rounded-chip` (6px), `rounded-md` (8px — buttons, inputs), `rounded-card` (10px — cards, frames), `rounded-pill` (999px)

**Hit target** → `--hit-min` (48px)

**Shadows** → `shadow-elev-0` (the faintest lift: a selected segment, a secondary button in an
action bar), `shadow-elev-1` (resting card), `shadow-elev-2` (dialogs / sheets, and a surface
that opened over another)

### Rules

- **Never use `font-family`, `font-size`, or `color` as inline styles** on text elements — use `<SText>`.
- **Never hardcode color hex/oklch values** in component templates or scoped CSS — use the CSS variables (`var(--color-action)`) or Tailwind utilities (`text-action`).
- **Never use arbitrary Tailwind values** like `text-[13px]` or `bg-[#abc]` — every value should trace to a design token.
- **Spacing:** use the 4px base scale (4 · 8 · 12 · 16 · 24 · 32 · 48). In Tailwind: `gap-1` → 4px, `gap-2` → 8px, `gap-4` → 16px, `gap-6` → 24px, `gap-8` → 32px.
- **One action color, one risk color.** `--color-action` (blue) = interactive affordances only. `--color-risk` (amber) = all warnings (stock, data, loss, archive). Do not introduce new semantic colors.
- **Phone door targets:** any tappable element on a mobile view must be `min-height: 48px` (`size="lg"` on buttons).
- **Motion:** hover/press transitions are always `120ms ease-out`. Sheet/dialog entrances are `200ms`. A segmented selection settles in `150ms`. Nothing else animates.
- **One focus treatment.** Every field focuses the same way: a 1px `--color-action` border plus a
  2px `--color-action` outline at `-1px` offset. Reaching for a field firms its border to
  `--color-fg-3` first. Buttons and rows take a 2px `--color-action` outline instead.
- **One disabled treatment.** A field that is not live recedes onto `--color-surface`, keeps its
  solid `--color-line` border, stops firming on hover, and takes `cursor: not-allowed` — but its
  **value stays at full `--color-fg`**. A locked field still holds something he needs to read, and
  greying the value is the one treatment that makes his own record harder to read than the
  screen's. Same on `SInput`, `SSelect`, `SCombobox`, `STextarea` and `STagInput`; `flat` and
  `accent` take no fill, since one draws no box by design and the other's border means something.
  Not to be confused with `derived`, which is dashed: disabled is *yours, not now*; dashed is
  *never yours*.
- **Validation appears in the row that has the problem**, expressed as the consequence
  (`blocks receiving`), never as a banner or a summary list elsewhere.
- **The dot, never the spinner.** Local-first saving is a state, not progress, and no screen
  where something is being typed may wait on the network or disable a control when it drops.
- **New atoms go in** `src/components/atoms/` and must be prefixed `S`.
- **Browser storage goes through** `@/utils/storage` — never `sessionStorage`, `localStorage` or
  `document.cookie` directly. Every access there is guarded (the *getter* throws in a private
  window, not just the setter), every key is namespaced `sho:`, and every value passes a
  `Validator<T>` on the way out, so a caller gets `T` or `null` and never a stale half-shape.
  Anything invalid or unparseable is dropped rather than re-rejected on the next mount, and a
  store that cannot be reached falls back to memory so the page still works.

  ```ts
  const filter = sessionValue<GroupFilter>('catalogue:group-filter', isString)
  filter.readOr(ALL_GROUPS)

  const drafts = sessionFamily<ItemDraftEntry>('item-draft', isDraftEntry)  // keyed by id
  drafts.read(42); drafts.ids(); drafts.clearAll()
  ```

  Session for anything half-finished; `localValue` only for a setting he would resent setting
  twice — never for unsaved work, which goes stale against figures that move. To add another
  backing store (cookies, IndexedDB), write a `StorageDriver` and export an accessor beside
  `sessionValue`; nothing above that file changes.

## Spec and contract workflow

What a user can do in each module is written in `../smartHome-backend/specs/<module>/module.spec`, and the API contract is `../smartHome-backend/openapi.json`. Both repos are reconciled from the backend folder with `/reconcile <module>`; see `../smartHome-backend/CLAUDE.md`.

When you change the dashboard in a session started here:

- Read a spec only as it is now. Older revisions and backups are blocked by `.claude/hooks/guard-spec-history.mjs`.
- Do not edit a spec. Ask the owner.
- Bind screens to the wire shape as it arrives. Do not add a mapper, adapter or fallback to make a response fit; if the contract is wrong for a screen, say so and change it on the backend.
- Display formatting (pesewas to GH₵, dates) stays in `src/utils/format.ts`.

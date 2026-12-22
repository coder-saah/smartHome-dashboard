<script setup lang="ts">
import { computed } from 'vue'
import { SBadge, SButton, SText } from '@/components/atoms'
import type { ApiCustomer } from '@/types/api'
import {
  CONTACT_KIND_LABEL,
  CONTACT_KIND_OPTIONS,
  quietFor,
  stagePhrase,
  STATUS_BADGE,
  type LoggedContact,
  type TapKind,
} from '@/types/customers'
import { splitOnMatch } from '@/utils/format'

const props = defineProps<{
  row: ApiCustomer
  query: string
  /** The contact logged against this row in this session, if there is one. */
  logged: LoggedContact | null
}>()

defineEmits<{
  open: []
  spoke: [kind: TapKind]
}>()

// The status the write answered with, once it has; the row's own until then.
const status = computed(() => props.logged?.status ?? props.row.status)
const stage = computed(() => stagePhrase({ ...props.row, status: status.value }))
const statusCaption = computed(() => props.logged?.caption ?? null)

const STATE_LABEL = { saving: 'saving', saved: 'saved', queued: 'queued', failed: 'not saved' } as const

const nameParts = computed(() => splitOnMatch(props.row.name, props.query))
const phoneParts = computed(() => splitOnMatch(props.row.phone ?? '', props.query))
</script>

<template>
  <div
    class="row"
    role="row"
    tabindex="0"
    @click="$emit('open')"
    @keydown.enter.self.prevent="$emit('open')"
    @keydown.space.self.prevent="$emit('open')"
  >
    <!-- Never an area, never a house. -->
    <span class="cell cell--customer" role="cell">
      <SText type="ui">
        <template v-for="(part, index) in nameParts" :key="index">
          <mark v-if="part.match" class="match">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </SText>
      <SText type="list-meta">
        <template v-for="(part, index) in phoneParts" :key="index">
          <mark v-if="part.match" class="match">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </SText>
    </span>

    <!-- One chip, and the caption the log's answer may add under it. -->
    <span class="cell cell--stacked" role="cell">
      <SBadge :variant="STATUS_BADGE[status]" size="status">{{ status }}</SBadge>
      <SText v-if="statusCaption" type="hint" color="action-ink">{{ statusCaption }}</SText>
    </span>

    <SText type="list-meta" color="fg-2" role="cell">{{ stage }}</SText>

    <span class="cell cell--stacked" role="cell">
      <template v-if="logged">
        <SText type="cell-prompt" color="action-ink">today</SText>
      </template>
      <template v-else>
        <SText type="list-figure">{{ quietFor(row) }}</SText>
      </template>
    </span>

    <!-- Her standing notes, logged contact or not: what he typed into the
         dialog went to her contact log, not to this. -->
    <span class="cell cell--notes" role="cell">
      <SText type="cell" :color="row.notes ? undefined : 'fg-2'" class="pretty">
        {{ row.notes ?? '—' }}
      </SText>
    </span>

    <!-- One tap logs it. Clicks in this cell never open her. -->
    <span class="cell cell--contact" role="cell" @click.stop>
      <SText
        v-if="logged"
        type="list-meta"
        :color="logged.state === 'failed' ? 'risk' : 'action-ink'"
        class="stamp"
      >
        ✓ {{ CONTACT_KIND_LABEL[logged.kind] }} · {{ logged.time }} · {{ STATE_LABEL[logged.state] }}
      </SText>
      <template v-else>
        <SButton
          v-for="option in CONTACT_KIND_OPTIONS"
          :key="option.value"
          variant="chrome"
          size="row"
          @click="$emit('spoke', option.value)"
        >
          {{ option.label }}
        </SButton>
      </template>
    </span>
  </div>
</template>

<style scoped>
/* The last row keeps its divider, unlike the catalogue's: the reference draws it
   against the footer's own top rule. */
.row {
  display: grid;
  grid-template-columns: var(--customer-columns);
  gap: 16px;
  padding: 12px 20px;
  min-height: 60px;
  border-bottom: 1px solid var(--color-divider);
  align-items: center;
  cursor: pointer;
  /* Colour only — nothing on this screen animates position or size. */
  transition: background-color 120ms ease-out;
}

.row:hover {
  background: var(--color-row-hover);
}

.row:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}

.cell--customer {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell--stacked {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.cell--notes {
  min-width: 0;
}

.cell--contact {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
}

/* The ink comes from the `color` prop; SText carries no role for the weight. */
.pretty {
  text-wrap: pretty;
}

.stamp {
  white-space: nowrap;
}

.match {
  background: var(--color-match-highlight);
  color: inherit;
  border-radius: 3px;
}
</style>

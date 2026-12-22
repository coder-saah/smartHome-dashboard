<script setup lang="ts">
import { computed } from 'vue'
import { SButton, SText } from '@/components/atoms'
import HouseReadSection from '@/components/house/HouseReadSection.vue'
import InstalledPhoneRoom from '@/components/house/InstalledPhoneRoom.vue'
import { compositionPhrase } from '@/data/houseRoomsCopy'
import {
  ADDRESS_LABEL,
  BLOCKS,
  COMPOSITION_FAILED,
  DIRECTIONS_LABEL,
  EDIT_HOUSE,
  HOUSE_FAILED,
  INSTALLED_FAILED,
  INSTALLED_TITLE,
  INTERNET_NOTES_LABEL,
  INTERNET_QUALITY_LABEL,
  NOT_RECORDED,
  PIN_LABEL,
} from '@/data/houseVisitCopy'
import { NOTHING_INSTALLED } from '@/data/installedCopy'
import type { ApiHouse, ApiInstalledGroup, ApiSpaceSlug } from '@/types/api'
import { INTERNET_QUALITY_OPTIONS } from '@/types/house'
import { roomIdOf } from '@/types/installed'
import { formatCoords } from '@/utils/format'

// CUS-15: the house on a phone, read top to bottom. Each block has its own read.
const props = defineProps<{
  house: ApiHouse | undefined
  houseLoading: boolean
  houseFailed: boolean
  composition: readonly { space_slug: ApiSpaceSlug; count: number }[] | undefined
  compositionLoading: boolean
  compositionFailed: boolean
  rooms: readonly ApiInstalledGroup[]
  installedLoading: boolean
  installedFailed: boolean
}>()

defineEmits<{
  retryHouse: []
  retryComposition: []
  retryInstalled: []
  edit: []
}>()

const text = (value: string | null | undefined) =>
  value && value.trim() !== '' ? value : null

const pin = computed(() =>
  props.house && props.house.gps_lat !== null && props.house.gps_lng !== null
    ? formatCoords(props.house.gps_lat, props.house.gps_lng)
    : null,
)

// `unknown` is the value a house starts with, so it reads as never filled.
const quality = computed(() => {
  const value = props.house?.internet_quality
  if (!value || value === 'unknown') return null
  return INTERNET_QUALITY_OPTIONS.find((option) => option.value === value)?.label ?? null
})

const fields = computed(() => {
  const house = props.house
  return {
    finding: [
      { label: DIRECTIONS_LABEL, value: text(house?.landmark_directions) },
      { label: ADDRESS_LABEL, value: text(house?.address_text) },
      { label: PIN_LABEL, value: pin.value },
    ],
    access: [{ label: null, value: text(house?.access_notes) }],
    wiring: [{ label: null, value: text(house?.wiring_notes) }],
    internet: [
      { label: INTERNET_QUALITY_LABEL, value: quality.value },
      { label: INTERNET_NOTES_LABEL, value: text(house?.internet_notes) },
    ],
  }
})

const blocks = computed(() =>
  (['finding', 'access', 'wiring', 'internet'] as const).map((key) => ({
    key,
    ...BLOCKS[key],
    fields: fields.value[key],
  })),
)
</script>

<template>
  <div>
    <HouseReadSection
      :loading="compositionLoading"
      :failed="compositionFailed"
      :failed-text="COMPOSITION_FAILED"
      :rows="1"
      @retry="$emit('retryComposition')"
    >
      <SText type="list-meta" color="fg-2">{{ compositionPhrase(composition ?? []) }}</SText>
    </HouseReadSection>

    <HouseReadSection
      v-for="block in blocks"
      :key="block.key"
      :index="block.index"
      :title="block.title"
      :loading="houseLoading"
      :failed="houseFailed"
      :failed-text="HOUSE_FAILED"
      @retry="$emit('retryHouse')"
    >
      <dl class="fields">
        <div v-for="field in block.fields" :key="field.label ?? block.key" class="field">
          <dt v-if="field.label"><SText type="label">{{ field.label }}</SText></dt>
          <dd>
            <SText v-if="field.value" type="body" class="value">{{ field.value }}</SText>
            <SText v-else type="body" color="fg-2-soft">{{ NOT_RECORDED }}</SText>
          </dd>
        </div>
      </dl>
    </HouseReadSection>

    <HouseReadSection
      :index="INSTALLED_TITLE.index"
      :title="INSTALLED_TITLE.title"
      :loading="installedLoading"
      :failed="installedFailed"
      :failed-text="INSTALLED_FAILED"
      :rows="4"
      flush
      @retry="$emit('retryInstalled')"
    >
      <SText v-if="rooms.length === 0" type="body" color="fg-2-soft" class="none">
        {{ NOTHING_INSTALLED }}
      </SText>
      <InstalledPhoneRoom
        v-for="room in rooms"
        :key="roomIdOf(room) ?? 'whole-house'"
        :room="room"
        :show-removed="false"
      />
    </HouseReadSection>

    <div class="footer">
      <SButton variant="secondary" size="lg" @click="$emit('edit')">{{ EDIT_HOUSE }}</SButton>
    </div>
  </div>
</template>

<style scoped>
.fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

dd {
  margin: 0;
}

/* Notes keep the line breaks they were typed with. */
.value {
  white-space: pre-line;
  text-wrap: pretty;
}

.none {
  margin: 0 16px;
}

.footer {
  display: flex;
  justify-content: flex-end;
  padding: 16px;
}
</style>

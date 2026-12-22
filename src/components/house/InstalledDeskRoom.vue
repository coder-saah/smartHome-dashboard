<script setup lang="ts">
import { computed } from 'vue'
import { SCombobox, SText } from '@/components/atoms'
import InstalledDeskRow from '@/components/house/InstalledDeskRow.vue'
import {
  activeCount,
  catalogueSearchDesk,
  NOTHING_INSTALLED,
  NOTHING_INSTALLED_META,
} from '@/data/installedCopy'
import type { ApiInstalledGroup } from '@/types/api'
import { spaceLabel } from '@/types/houseVisit'
import {
  isRemovedOnly,
  lineKey,
  roomHasFault,
  roomIdOf,
  roomIsEmpty,
  roomNameOf,
  roomOnWall,
  type CountField,
} from '@/types/installed'

/**
 * One room as a group of rows — a heading, its devices, and a rule under it.
 *
 * The heading row is where the amber tint goes when something in the room is
 * faulty, so the room he is going to is found by running an eye down the left
 * edge rather than by reading the faulty column.
 *
 * **Removed lines are off by default and always on in correction mode.** They
 * have to be visible there because correcting a swap means moving a count out
 * of one line and into another, and a line he cannot see is a line he cannot
 * move a count into.
 */
const props = defineProps<{
  room: ApiInstalledGroup
  /** Every room of the house, for the move control. */
  rooms: readonly ApiInstalledGroup[]
  showRemoved: boolean
  correcting: boolean
  /**
   * Whether a step can be made at all. The API cannot empty a row or put one
   * back to `active`, so the last unit of a status has nowhere to go — the `−`
   * is inert there rather than failing after the press. See
   * `useHouseInstalledEditor`.
   */
  canStep: (deviceId: string, field: CountField, by: number) => boolean
  /**
   * The catalogue, as this field offers it. Read once by the screen and
   * filtered in the field: `GET /items` is unpaginated, so a keystroke narrows
   * the list without a round trip — the same bargain the catalogue list makes.
   */
  catalogue: readonly { label: string; value: number }[]
}>()

const emit = defineEmits<{
  step: [deviceId: string, field: CountField, by: number]
  add: [roomId: number | null, itemId: number]
  move: [deviceId: string, roomId: number]
}>()

const roomId = computed(() => roomIdOf(props.room))
const name = computed(() => roomNameOf(props.room))
const keyOf = (itemId: number) => lineKey(roomId.value, itemId)

const moveTo = computed(() =>
  props.rooms.flatMap((other) =>
    other.room && other.room.id !== roomId.value
      ? [{ label: other.room.name, value: String(other.room.id) }]
      : [],
  ),
)

/**
 * Picking an item puts one of it on this room's wall and empties the field for
 * the next — there is no second button to press afterwards, for the same reason
 * there is no save button anywhere on this screen.
 */
function pick(itemId: number | string) {
  if (typeof itemId === 'number') emit('add', roomId.value, itemId)
}

const faulted = computed(() => roomHasFault(props.room))
const empty = computed(() => roomIsEmpty(props.room))

const devices = computed(() =>
  props.room.items.filter(
    (device) => !isRemovedOnly(device) || props.showRemoved || props.correcting,
  ),
)

/**
 * `bedroom · 4 active`, or `bedroom · nothing installed`.
 *
 * The whole-house group has no type, so it says only what it holds.
 */
const meta = computed(() => {
  const says = empty.value ? NOTHING_INSTALLED_META : activeCount(roomOnWall(props.room))
  return props.room.room === null ? says : `${spaceLabel(props.room.room.space_slug)} · ${says}`
})
</script>

<template>
  <section class="group">
    <div class="head" :class="{ 'head--fault': faulted }">
      <SText type="pane-title" as="h3">{{ name }}</SText>
      <SText type="cell-meta" color="fg-2-soft">{{ meta }}</SText>
    </div>

    <div v-if="empty" class="empty">
      <SText type="meta" color="fg-2-soft" class="empty-box">{{ NOTHING_INSTALLED }}</SText>
    </div>

    <InstalledDeskRow
      v-for="device in devices"
      :key="keyOf(device.item_id)"
      :device="device"
      :line-id="keyOf(device.item_id)"
      :move-to="moveTo"
      :correcting="correcting"
      :can-step="canStep"
      @step="(field, by) => $emit('step', keyOf(device.item_id), field, by)"
      @move="$emit('move', keyOf(device.item_id), $event)"
    />

    <div v-if="correcting" class="add">
      <SCombobox
        :model-value="undefined"
        :options="[...catalogue]"
        :placeholder="catalogueSearchDesk(name)"
        :aria-label="`Add to ${name} from catalogue`"
        size="row"
        dashed
        hide-chevron
        class="search"
        @update:model-value="pick"
      />
    </div>

    <!-- Read mode closes a group with air; correction mode closes it with the
         field that adds to it, which is the same job done by a control. -->
    <div v-else class="tail" />
  </section>
</template>

<style scoped>
.group {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--color-line);
}

.head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 14px 12px 6px;
}

/* The one row-level amber on the page: a room with something wrong in it. */
.head--fault {
  background: var(--color-row-risk-tint);
}

.empty {
  padding: 4px 12px 14px;
}

/* Dashed, because nothing being here is the system's observation rather than
   something he set. */
.empty-box {
  display: inline-block;
  padding: 8px 10px;
  border: 1px dashed var(--color-fg-3);
  border-radius: var(--radius-chip);
}

.add {
  padding: 4px 12px 12px 26px;
}

/* Fixed, not fluid: a search that grew with the table would read as a column. */
.search {
  width: 360px;
  max-width: 100%;
}

.tail {
  height: 8px;
}
</style>

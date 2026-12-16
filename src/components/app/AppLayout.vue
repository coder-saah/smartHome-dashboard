<script setup lang="ts">
import { computed } from 'vue'
import AppBar from '@/components/app/AppBar.vue'
import AppTabBar from '@/components/app/AppTabBar.vue'
import { useOnline } from '@/composables/useOnline'
import { saveState } from '@/composables/useSaveState'
import { formatWeekdayDate } from '@/utils/format'

withDefaults(
  defineProps<{
    /**
     * The app bar and the tab bar. Off for the phone frame, which carries its own
     * header and is the device rather than a frame inside one.
     */
    chrome?: boolean
  }>(),
  { chrome: true },
)

const online = useOnline()

/** Today's, read once on mount: the bar dates the session, not the minute. */
const today = formatWeekdayDate()

/**
 * What the bar says about the session. Losing the connection outranks a save
 * state, because it explains it — and a write that failed says so rather than
 * letting "all changes saved" stand over an unsaved change.
 */
const status = computed(() => {
  if (!online.value) return 'No connection — showing last known counts'
  if (saveState.value === 'saving') return `${today} · saving`
  if (saveState.value === 'failed') return `${today} · not saved`
  // `idle` and `saved` read the same: nothing is outstanding either way.
  return `${today} · all changes saved`
})

const alarmed = computed(() => !online.value || saveState.value === 'failed')
</script>

<template>
  <main class="page">
    <div class="frame">
      <template v-if="chrome">
        <AppBar :status="status" :alarmed="alarmed" />
        <AppTabBar />
      </template>
      <slot />
    </div>
  </main>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--color-bg);
}

/* The frame is the window: every section fills it edge to edge, under the
   same app bar, on every device. */
.frame {
  width: 100%;
  min-height: 100vh;
  background: var(--color-bg);
  /* `clip` rather than `hidden`: it contains overflow without becoming a
     scroll container, so the sticky table header still works. */
  overflow: clip;
  /* The reference sets no line-height, so rows sit at the fonts' own metrics. */
  line-height: normal;
}
</style>

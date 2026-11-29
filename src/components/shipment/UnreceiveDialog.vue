<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { SButton, SText } from '@/components/atoms'

/**
 * Undoing a receive is reversible — receiving it again puts it back — so the
 * dialog says what it does rather than warning, and neither button is a red one.
 */
const props = defineProps<{
  shipmentRef: string
  /** The write is in flight, so the dialog does not take a second press. */
  undoing?: boolean
  /** The write came back refused. Said here, where the press was. */
  writeError?: string
}>()

const emit = defineEmits<{ unreceive: []; dismiss: [] }>()

const subject = computed(() => props.shipmentRef || 'this shipment')

const dialogEl = ref<HTMLDivElement | null>(null)
/** Focus opens on `Keep`: the reversible act still should not be one keystroke. */
const keepButton = ref<InstanceType<typeof SButton> | null>(null)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('dismiss')
    return
  }
  if (event.key !== 'Tab') return

  const focusable = dialogEl.value?.querySelectorAll<HTMLElement>('button, [href]')
  if (!focusable || focusable.length === 0) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  ;(keepButton.value?.$el as HTMLElement | undefined)?.focus()
})

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="scrim" @mousedown.self="emit('dismiss')">
    <div
      ref="dialogEl"
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unreceive-title"
    >
      <SText id="unreceive-title" type="dialog-title" as="h2">
        Undo receiving {{ subject }}?
      </SText>

      <SText type="body" class="consequence">
        It goes back to a draft. Every line's units come back out of stock as a reversing
        movement, and the history keeps both. Units already used on a job can leave stock below
        zero until the next shipment.
      </SText>

      <SText v-if="writeError" type="row-meta" color="risk" class="consequence" role="alert">
        {{ writeError }}
      </SText>

      <div class="buttons">
        <SButton
          variant="secondary-risk"
          size="md"
          :loading="undoing"
          @click="emit('unreceive')"
        >
          Undo receive
        </SButton>
        <SButton
          ref="keepButton"
          variant="ghost"
          size="md"
          :disabled="undoing"
          @click="emit('dismiss')"
        >
          Keep it received
        </SButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--color-scrim);
}

.dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 420px;
  max-width: 100%;
  padding: 22px;
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-elev-2);
  line-height: normal;
}

.consequence {
  line-height: 1.6;
}

.buttons {
  display: flex;
  gap: 8px;
}
</style>

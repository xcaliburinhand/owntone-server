<template>
  <button :disabled="queueStore.isEmpty" @click="next">
    <mdicon
      class="icon"
      name="skip-forward"
      :title="$t('player.button.skip-forward')"
    />
  </button>
</template>

<script setup>
import { onMounted } from 'vue'
import player from '@/api/player'
import { useQueueStore } from '@/stores/queue'

const queueStore = useQueueStore()

const next = () => {
  player.next()
}

onMounted(() => {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('nexttrack', next)
  }
})
</script>

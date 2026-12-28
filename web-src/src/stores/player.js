import { defineStore } from 'pinia'
import library from '@/api/library'
import player from '@/api/player'
import { useQueueStore } from '@/stores/queue'

export const usePlayerStore = defineStore('PlayerStore', {
  actions: {
    async initialise() {
      this.$state = await player.state()
      // Kept apart from item_progress_ms, which Now Playing advances itself
      this.serverProgressMs = this.item_progress_ms
      this.refreshedAt = Date.now()
      const trackId = useQueueStore().current.track_id
      if (trackId) {
        const data = await library.track(trackId)
        this.lyricsContent = data.lyrics || ''
      }
    }
  },
  getters: {
    isMuted: (state) => state.volume === 0,
    isPlaying: (state) => state.state === 'play',
    isRepeatAll: (state) => state.repeat === 'all',
    isRepeatOff: (state) => state.repeat === 'off',
    isRepeatSingle: (state) => state.repeat === 'single',
    isStopped: (state) => state.state === 'stop'
  },
  state: () => ({
    consume: false,
    item_id: 0,
    item_length_ms: 0,
    item_progress_ms: 0,
    lyricsContent: '',
    refreshedAt: 0,
    repeat: 'off',
    serverProgressMs: 0,
    showLyrics: false,
    shuffle: false,
    state: 'stop',
    volume: 0
  })
})

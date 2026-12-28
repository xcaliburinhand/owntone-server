import player from '@/api/player'
import { usePlayerStore } from '@/stores/player'
import { useQueueStore } from '@/stores/queue'
import { watch } from 'vue'

// Same offsets as the seek buttons on the Now Playing page
const SEEK_BACKWARD_MS = 10000
const SEEK_FORWARD_MS = 30000

const setHandler = (action, handler) => {
  try {
    navigator.mediaSession.setActionHandler(action, handler)
  } catch {
    // The browser does not support this action
  }
}

const registerTransportHandlers = (queueStore) => {
  // Explicit actions rather than a toggle, so a stale page cannot invert them
  setHandler('play', () => player.play())
  setHandler('pause', () => {
    if (queueStore.isPauseAllowed) {
      player.pause()
    } else {
      player.stop()
    }
  })
  setHandler('stop', () => player.stop())
  setHandler('nexttrack', () => player.next())
  setHandler('previoustrack', () => player.previous())
  setHandler('seekto', ({ seekTime }) => {
    if (queueStore.current.length_ms > 0) {
      player.seekToPosition(Math.round(seekTime * 1000))
    }
  })
}

/*
 * Some platforms show these in place of next and previous, so they are only
 * registered for the media that has seek buttons in the player
 */
const registerSeekHandlers = (mediaKind) => {
  let backward = null
  let forward = null
  if (['podcast', 'audiobook'].includes(mediaKind)) {
    backward = () => player.seek(-SEEK_BACKWARD_MS)
    forward = () => player.seek(SEEK_FORWARD_MS)
  }
  setHandler('seekbackward', backward)
  setHandler('seekforward', forward)
}

const updatePlaybackState = (playerStore, queueStore) => {
  if (playerStore.isStopped || queueStore.isEmpty) {
    navigator.mediaSession.playbackState = 'none'
  } else if (playerStore.isPlaying) {
    navigator.mediaSession.playbackState = 'playing'
  } else {
    navigator.mediaSession.playbackState = 'paused'
  }
}

const updateMetadata = (track) => {
  if (!track.id) {
    navigator.mediaSession.metadata = null
    return
  }
  const artwork = []
  if (track.artwork_url) {
    artwork.push({ src: track.artwork_url })
  }
  navigator.mediaSession.metadata = new window.MediaMetadata({
    album: track.album,
    artist: track.artist,
    artwork,
    title: track.title
  })
}

// Where the server is now, going by what it last reported
const currentPositionMs = (playerStore) => {
  if (playerStore.isPlaying) {
    return playerStore.serverProgressMs + Date.now() - playerStore.refreshedAt
  }
  return playerStore.serverProgressMs
}

const updatePosition = (playerStore, track) => {
  if (!('setPositionState' in navigator.mediaSession)) {
    return
  }
  // Nothing to show when stopped, or for live streams, which have no duration
  if (playerStore.isStopped || !(track.length_ms > 0)) {
    navigator.mediaSession.setPositionState()
    return
  }
  const duration = track.length_ms / 1000
  const position = currentPositionMs(playerStore) / 1000
  navigator.mediaSession.setPositionState({
    duration,
    playbackRate: 1,
    position: Math.max(0, Math.min(position, duration))
  })
}

/*
 * Publishes the server's player state to the browser's media controls. Call
 * once, from the application root, so that it works on every page.
 */
export default () => {
  if (!('mediaSession' in navigator)) {
    return
  }
  const playerStore = usePlayerStore()
  const queueStore = useQueueStore()

  registerTransportHandlers(queueStore)

  watch(() => queueStore.current.media_kind, registerSeekHandlers, {
    immediate: true
  })
  watch(
    () => [playerStore.state, queueStore.isEmpty],
    () => updatePlaybackState(playerStore, queueStore),
    { immediate: true }
  )
  watch(() => queueStore.current, updateMetadata, { immediate: true })
  // The browser advances the position itself between server updates
  watch(
    () => [
      playerStore.refreshedAt,
      playerStore.state,
      queueStore.current.id,
      queueStore.current.length_ms
    ],
    () => updatePosition(playerStore, queueStore.current),
    { immediate: true }
  )
}

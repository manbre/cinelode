export const AUTOMATIC_SUBTITLES = '-1'
export const PREVIEW_POSTER_MS = 4000
export const MIN_RESUME_SECONDS = 300

export function getResumeProgress(position, duration) {
  if (!Number.isFinite(position) || !Number.isFinite(duration)
      || position < MIN_RESUME_SECONDS || duration - position < MIN_RESUME_SECONDS) {
    return null
  }
  return {
    percent: position / duration * 100,
    remainingMinutes: Math.ceil((duration - position) / 60),
  }
}

export function isPlayerFullscreen(player, fullscreenElement) {
  return player != null && player === fullscreenElement
}

export function canStartPreviewDelay(selectedMovie, startupReady, posterReady) {
  return Boolean(startupReady && selectedMovie && selectedMovie.source !== 'EXTERNAL' &&
    (!selectedMovie.posterUrl || posterReady))
}

const LANGUAGE_CODES = {
  deu: 'de',
  ger: 'de',
  eng: 'en',
  fra: 'fr',
  fre: 'fr',
  spa: 'es',
  ita: 'it',
  jpn: 'ja',
  zho: 'zh',
  chi: 'zh',
  kor: 'ko',
  nld: 'nl',
  dut: 'nl',
  por: 'pt',
  rus: 'ru',
  ara: 'ar',
  hin: 'hi',
  und: '',
}

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' })

export function getPlaybackBase(selectedMovie) {
  return selectedMovie.source === 'SERIES'
    ? `/api/series/episodes/${selectedMovie.episodeId}`
    : `/api/movies/${selectedMovie.id}`
}

export function buildPlaybackUrl(selectedMovie, {
  isFullPlayback,
  selectedAudioTrack,
  selectedSubtitleTrack,
  playbackStart,
  previewIteration,
  widePreview = false,
}) {
  if (!selectedMovie || selectedMovie.source === 'EXTERNAL') {
    return ''
  }

  const params = new URLSearchParams()
  if (isFullPlayback) {
    if (selectedAudioTrack) {
      params.set('audioTrack', selectedAudioTrack)
    }
    if (selectedSubtitleTrack === AUTOMATIC_SUBTITLES) {
      params.set('forcedSubtitles', 'true')
    } else if (selectedSubtitleTrack) {
      params.set('subtitleTrack', selectedSubtitleTrack)
    }
    if (playbackStart > 0) {
      params.set('start', playbackStart.toFixed(3))
    }
  } else {
    params.set('preview', 'true')
    params.set('cycle', String(previewIteration))
    if (widePreview) {
      params.set('wide', 'true')
    }
  }
  const query = params.toString()
  return `${getPlaybackBase(selectedMovie)}/play${query ? `?${query}` : ''}`
}

// Formats playback values for display in the player controls.
export function formatTime(seconds) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainingSeconds = safeSeconds % 60
  const time = [minutes, remainingSeconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
  return hours ? `${hours}:${time}` : time
}

// Match the backend's implicit audio selection when no track index is requested.
export function getActiveAudioTrack(audioTracks, selectedIndex) {
  if (selectedIndex !== '') {
    return audioTracks.find((track) => String(track.index) === String(selectedIndex))
  }
  return audioTracks.find((track) => {
    const language = track.language?.toLowerCase() ?? ''
    const title = track.title?.toLowerCase() ?? ''
    return ['de', 'deu', 'ger', 'german'].includes(language)
      || language.startsWith('de-') || title.includes('deutsch') || title.includes('german')
  }) ?? audioTracks.find((track) => track.defaultTrack) ?? audioTracks[0]
}

function normalizeTrackLanguage(language) {
  const code = language?.trim().toLowerCase() ?? ''
  return LANGUAGE_CODES[code] ?? code
}

export function firstSubtitleTrackPerLanguage(tracks) {
  const seen = new Set()
  return tracks.filter((track) => {
    if (track.type !== 'subtitle') return false
    const language = normalizeTrackLanguage(track.language?.split(/[-_]/, 1)[0])
    if (!language) return true
    if (seen.has(language)) return false
    seen.add(language)
    return true
  })
}

export function audioTrackLabel(track, index) {
  return trackLanguageLabel(track) || `Track ${index + 1}`
}

function trackLanguageLabel(track) {
  const languageCode = normalizeTrackLanguage(track.language)
  return languageCode ? languageNames.of(languageCode) : ''
}

export function trackLabel(track, index) {
  const language = trackLanguageLabel(track)
  const title = track.title?.trim()

  if (language && title) {
    return `${language} — ${title}`
  }
  if (language || title) {
    return language || title
  }
  return `Track ${index + 1}`
}

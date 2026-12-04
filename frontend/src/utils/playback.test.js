import assert from 'node:assert/strict'
import test from 'node:test'
import { audioTrackLabel, AUTOMATIC_SUBTITLES, buildPlaybackUrl, canStartPreviewDelay, firstSubtitleTrackPerLanguage, formatTime, getActiveAudioTrack, getPlaybackBase, getResumeProgress, isPlayerFullscreen, PREVIEW_POSTER_MS, trackLabel } from './playback.js'

test('builds a preview URL for movies', () => {
  assert.equal(buildPlaybackUrl(
    { source: 'LOCAL', id: 12 },
    {
      isFullPlayback: false,
      selectedAudioTrack: '',
      selectedSubtitleTrack: '',
      playbackStart: 0,
      previewIteration: 2,
    }
  ), '/api/movies/12/play?preview=true&cycle=2')
})

test('wide preview URLs request a device-safe aspect crop', () => {
  assert.equal(buildPlaybackUrl({ source: 'LOCAL', id: 12 }, {
    isFullPlayback: false,
    previewIteration: 2,
    widePreview: true,
  }), '/api/movies/12/play?preview=true&cycle=2&wide=true')
})

test('builds full-playback URLs for series with selected tracks and seek position', () => {
  const episode = { source: 'SERIES', episodeId: 7 }
  assert.equal(getPlaybackBase(episode), '/api/series/episodes/7')
  assert.equal(buildPlaybackUrl(episode, {
    isFullPlayback: true,
    selectedAudioTrack: '2',
    selectedSubtitleTrack: '5',
    playbackStart: 45.1254,
    previewIteration: 0,
  }), '/api/series/episodes/7/play?audioTrack=2&subtitleTrack=5&start=45.125')
})

test('returns no playback URL when no catalog item is selected', () => {
  assert.equal(buildPlaybackUrl(null, {}), '')
})

test('never starts a preview or transcode for an external movie', () => {
  assert.equal(buildPlaybackUrl({ source: 'EXTERNAL', id: 12 }, {}), '')
})

test('formats playback positions, including hours', () => {
  assert.equal(formatTime(65.9), '01:05')
  assert.equal(formatTime(3661), '1:01:01')
})

test('formats invalid and negative positions safely', () => {
  assert.equal(formatTime(Number.NaN), '00:00')
  assert.equal(formatTime(-1), '00:00')
})

test('uses track title when language is unavailable', () => {
  assert.equal(trackLabel({ language: 'und', title: 'Commentary' }, 0), 'Commentary')
})

test('falls back to a numbered label when track metadata is missing', () => {
  assert.equal(trackLabel({}, 1), 'Track 2')
})

test('starts the four-second poster delay only when the internal preview is visible', () => {
  const movie = { source: 'LOCAL', posterUrl: '/poster' }
  assert.equal(PREVIEW_POSTER_MS, 4000)
  assert.equal(canStartPreviewDelay(movie, false, true), false)
  assert.equal(canStartPreviewDelay(movie, true, false), false)
  assert.equal(canStartPreviewDelay(movie, true, true), true)
  assert.equal(canStartPreviewDelay({ source: 'SERIES' }, true, false), true)
  assert.equal(canStartPreviewDelay({ source: 'EXTERNAL', posterUrl: '/poster' }, true, true), false)
})

test('recognizes the player leaving fullscreen, including when it unmounts', () => {
  const player = {}
  assert.equal(isPlayerFullscreen(player, player), true)
  assert.equal(isPlayerFullscreen(player, null), false)
  assert.equal(isPlayerFullscreen(player, {}), false)
  assert.equal(isPlayerFullscreen(null, null), false)
})


test('calculates resume progress and rounds up remaining minutes', () => {
  assert.deepEqual(getResumeProgress(1800, 3600), { percent: 50, remainingMinutes: 30 })
  assert.equal(getResumeProgress(1800, 3601).remainingMinutes, 31)
  assert.equal(getResumeProgress(299, 3600), null)
  assert.equal(getResumeProgress(3301, 3600), null)
  assert.equal(getResumeProgress(1800, NaN), null)
})

test('shows only the first subtitle track per known language in source order', () => {
  const tracks = [
    { type: 'audio', index: 0, language: 'ger' },
    { type: 'subtitle', index: 3, language: ' ger ' },
    { type: 'subtitle', index: 4, language: 'deu', defaultTrack: true },
    { type: 'subtitle', index: 5, language: 'eng' },
    { type: 'subtitle', index: 6, language: 'en-US' },
    { type: 'subtitle', index: 7, language: 'und' },
    { type: 'subtitle', index: 8 },
  ]
  assert.deepEqual(firstSubtitleTrackPerLanguage(tracks).map(({ index }) => index), [3, 5, 7, 8])
})

test('requests automatic forced subtitles separately from subtitles off', () => {
  const movie = { source: 'LOCAL', id: 12 }
  const options = { isFullPlayback: true, selectedAudioTrack: '2' }
  assert.equal(buildPlaybackUrl(movie, { ...options, selectedSubtitleTrack: AUTOMATIC_SUBTITLES }),
    '/api/movies/12/play?audioTrack=2&forcedSubtitles=true')
  assert.equal(buildPlaybackUrl(movie, { ...options, selectedSubtitleTrack: '' }),
    '/api/movies/12/play?audioTrack=2')
})

test('identifies the audio track actually played for implicit and explicit selections', () => {
  const defaultEnglish = { index: 1, language: 'eng', defaultTrack: true }
  const firstFrench = { index: 2, language: 'fra' }
  const german = { index: 3, language: 'ger' }
  assert.equal(getActiveAudioTrack([firstFrench, defaultEnglish, german], ''), german)
  assert.equal(getActiveAudioTrack([firstFrench, defaultEnglish], ''), defaultEnglish)
  assert.equal(getActiveAudioTrack([firstFrench], ''), firstFrench)
  assert.equal(getActiveAudioTrack([defaultEnglish, german], '1'), defaultEnglish)
  assert.equal(getActiveAudioTrack([], ''), undefined)
})

test('uses only the language in audio track labels', () => {
  assert.equal(audioTrackLabel({ language: 'eng', title: 'Surround 5.1', defaultTrack: true }, 0), 'English')
  assert.equal(audioTrackLabel({ language: 'deu', title: 'Stereo' }, 1), 'German')
  assert.equal(audioTrackLabel({ language: 'und', title: 'Surround 5.1' }, 2), 'Track 3')
})

test('uses English language names for subtitle tracks', () => {
  assert.equal(trackLabel({ language: 'eng' }, 0), 'English')
  assert.equal(trackLabel({ language: 'deu' }, 1), 'German')
})

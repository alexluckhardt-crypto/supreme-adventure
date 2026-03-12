import type { TranscriptResult, TranscriptSegment } from '@/types'

const DEMO_KEYWORDS = [
  'look', 'see', 'watch', 'here', 'this', 'feel', 'smooth', 'works', 'doing',
  'applying', 'apply', 'using', 'use', 'show', 'showing', 'notice', 'can tell',
  'right here', 'like this', 'texture', 'consistency', 'formula', 'actually',
  'literally', 'demonstration', 'demo', 'try', 'testing', 'see how', 'look how',
  'check', 'results', 'difference', 'before', 'after', 'transform',
]

function isDemoSegment(text: string): boolean {
  const lower = text.toLowerCase()
  return DEMO_KEYWORDS.some(kw => lower.includes(kw))
}

export async function transcribeVideo(
  videoUrl: string,
  openaiKey: string
): Promise<TranscriptResult> {
  // Fetch the video
  const videoRes = await fetch(videoUrl)
  if (!videoRes.ok) {
    throw new Error(`Cannot fetch video (${videoRes.status}). Check Supabase bucket is public.`)
  }

  const buffer = await videoRes.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 1000) throw new Error('Video file appears empty or corrupt.')

  // Detect type from URL (strip query params first)
  const cleanUrl = videoUrl.split('?')[0].toLowerCase()
  const isMov = cleanUrl.endsWith('.mov')
  const mimeType = isMov ? 'video/quicktime' : 'video/mp4'
  const fileName = isMov ? 'video.mov' : 'video.mp4'

  // Whisper hard limit is 25MB. If larger, send first 24MB chunk.
  // This still captures all speech for typical short-form videos.
  const MB = bytes.length / (1024 * 1024)
  const chunk = MB > 24 ? bytes.slice(0, 24 * 1024 * 1024) : bytes

  const form = new FormData()
  form.append('file', new Blob([chunk], { type: mimeType }), fileName)
  form.append('model', 'whisper-1')
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'segment')
  form.append('timestamp_granularities[]', 'word')

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openaiKey}` },
    body: form,
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Whisper failed (${res.status}): ${err.slice(0, 200)}`)
  }

  const data = await res.json()

  const segments: TranscriptSegment[] = (data.segments ?? []).map((s: any) => ({
    text: (s.text ?? '').trim(),
    start: typeof s.start === 'number' ? s.start : 0,
    end: typeof s.end === 'number' ? s.end : 0,
    isDemoMoment: isDemoSegment(s.text ?? ''),
  }))

  return {
    fullText: data.text ?? '',
    segments,
    duration: segments.length > 0 ? segments[segments.length - 1].end : 0,
    language: data.language ?? 'en',
    usedMock: false,
  }
}

export function mockTranscript(productName: string): TranscriptResult {
  const name = productName || 'this product'
  return {
    fullText: `Okay so I have been using ${name} for about three weeks now and I genuinely cannot believe the results. Look at this - you can see right here how smooth and even it looks. This is the actual product being applied. I was super skeptical at first but honestly it works so well. The texture is amazing and feel how smooth this is. I am literally obsessed. If you want to try it the link is in my bio.`,
    duration: 28.5,
    language: 'en',
    usedMock: true,
    segments: [
      { text: `Okay so I have been using ${name} for about three weeks now`, start: 0, end: 4.5, isDemoMoment: false },
      { text: 'and I genuinely cannot believe the results.', start: 4.5, end: 7.2, isDemoMoment: false },
      { text: 'Look at this - you can see right here how smooth and even it looks.', start: 7.2, end: 11.8, isDemoMoment: true },
      { text: 'This is the actual product being applied.', start: 11.8, end: 14.5, isDemoMoment: true },
      { text: 'I was super skeptical at first but honestly it works so well.', start: 14.5, end: 18.9, isDemoMoment: false },
      { text: 'The texture is amazing and feel how smooth this is.', start: 18.9, end: 23.1, isDemoMoment: true },
      { text: 'I am literally obsessed.', start: 23.1, end: 25.0, isDemoMoment: false },
      { text: 'If you want to try it the link is in my bio.', start: 25.0, end: 28.5, isDemoMoment: false },
    ],
  }
}

import type { TranscriptResult, TranscriptSegment, AllVariants, EditVariant, Cut } from '@/types'

const MODEL = 'claude-opus-4-5-20251101'

function enforceProtectedSegments(cuts: Cut[], demoSegs: TranscriptSegment[]): Cut[] {
  const result = [...cuts]
  for (const demo of demoSegs) {
    const overlap = result.find(c => c.startSeconds < demo.end && c.endSeconds > demo.start)
    if (overlap) {
      overlap.startSeconds = Math.min(overlap.startSeconds, demo.start)
      overlap.endSeconds = Math.max(overlap.endSeconds, demo.end)
      if (!overlap.label.includes('demo')) overlap.label += '_demo'
    } else {
      result.push({ startSeconds: demo.start, endSeconds: demo.end, label: 'demo_PROTECTED' })
    }
  }
  return result.sort((a, b) => a.startSeconds - b.startSeconds)
}

export async function generateEditPlansFromTranscript(
  transcript: TranscriptResult,
  stylePackName: string,
  productName: string,
  productNotes: string,
  salesIntensity: number,
): Promise<AllVariants> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return mockEditPlans(transcript, productName)

  const demoSegs = transcript.segments.filter(s => s.isDemoMoment)
  const nonDemoSegs = transcript.segments.filter(s => !s.isDemoMoment)

  const transcriptText = transcript.segments
    .map(s => `[${s.start.toFixed(1)}s→${s.end.toFixed(1)}s]${s.isDemoMoment ? ' 🔒DEMO' : ''}: "${s.text}"`)
    .join('\n')

  const prompt = `You are an expert TikTok Shop video editor. Create 4 edit variants from this transcript.

PRODUCT: ${productName}
${productNotes ? `NOTES: ${productNotes}` : ''}
STYLE: ${stylePackName}
SALES INTENSITY: ${salesIntensity}/5
TOTAL DURATION: ${transcript.duration.toFixed(1)}s

TRANSCRIPT:
${transcriptText}

RULES:
1. 🔒DEMO segments must be kept COMPLETELY INTACT — never split them
2. Each variant should be 20-40 seconds
3. All timestamps must come from the transcript above
4. Each variant needs a different hook strategy

Return ONLY valid JSON with this exact structure:
{
  "A": {
    "variantName": "Max Conversion",
    "strategy": "one sentence strategy",
    "hookText": "opening caption text",
    "hookType": "Bold Claim",
    "ctaText": "CTA caption text",
    "totalDurationSeconds": 28,
    "styleMatchScore": 92,
    "cuts": [
      { "startSeconds": 0.0, "endSeconds": 4.5, "label": "hook" }
    ],
    "captions": [
      { "text": "CAPTION", "startSeconds": 0.0, "endSeconds": 3.0, "style": "bold_center", "fontSize": 64, "color": "#FFFFFF", "outlineColor": "#000000" }
    ]
  },
  "B": { "variantName": "Authentic UGC", ... },
  "C": { "variantName": "Fast Hook", ... },
  "D": { "variantName": "Trust Builder", ... }
}`

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!res.ok) throw new Error(`Claude API ${res.status}`)

    const data = await res.json()
    const raw: string = data.content?.[0]?.text ?? ''
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('No JSON in Claude response')

    const parsed = JSON.parse(match[0]) as AllVariants

    // Enforce demo protection on every variant
    for (const key of ['A', 'B', 'C', 'D'] as const) {
      if (parsed[key]?.cuts) {
        parsed[key].cuts = enforceProtectedSegments(parsed[key].cuts, demoSegs)
      }
    }

    return parsed
  } catch (err) {
    console.error('transcriptEditPlanner error:', err)
    return mockEditPlans(transcript, productName)
  }
}

export function mockEditPlans(transcript: TranscriptResult, productName: string): AllVariants {
  const segs = transcript.segments
  const first = segs[0] ?? { start: 0, end: 4, text: productName, isDemoMoment: false }
  const last = segs[segs.length - 1] ?? { start: 25, end: 28.5, text: 'link in bio', isDemoMoment: false }
  const demoSegs = segs.filter(s => s.isDemoMoment)
  const demo = demoSegs[0] ?? segs[Math.floor(segs.length / 2)] ?? { start: 7, end: 15, text: '', isDemoMoment: true }
  const demoCuts: Cut[] = demoSegs.map(s => ({ startSeconds: s.start, endSeconds: s.end, label: 'demo_PROTECTED' }))

  const base = (
    name: string, strategy: string, hookText: string, hookType: string,
    ctaText: string, score: number, captionText: string, ctaCaption: string
  ): EditVariant => ({
    variantName: name,
    strategy,
    hookText,
    hookType,
    ctaText,
    totalDurationSeconds: Math.min(30, transcript.duration),
    styleMatchScore: score,
    cuts: [
      { startSeconds: first.start, endSeconds: first.end, label: 'hook' },
      ...demoCuts,
      { startSeconds: last.start, endSeconds: last.end, label: 'cta' },
    ],
    captions: [
      { text: captionText, startSeconds: 0, endSeconds: 3, style: 'bold_center', fontSize: 64, color: '#FFFFFF', outlineColor: '#000000' },
      { text: ctaCaption, startSeconds: Math.max(0, last.start - first.start - 3), endSeconds: Math.max(3, last.end - first.start), style: 'bottom_third', fontSize: 48, color: '#FFFF00', outlineColor: '#000000' },
    ],
  })

  return {
    A: base('Max Conversion', 'Lead with strongest claim, show full demo, close hard.', first.text.slice(0, 50) || `${productName} actually works`, 'Bold Claim', 'Link in bio ⬆️', 92, `${productName.toUpperCase()} ACTUALLY WORKS`, 'Link in bio ⬆️ before it sells out'),
    B: base('Authentic UGC', 'Real talk opener, full demo, soft close.', 'I was SO skeptical about this...', 'Pain Point', 'Try it — link in bio', 87, 'I was SO skeptical...', 'link in bio if you want to try'),
    C: base('Fast Hook', 'Pattern interrupt, rapid demo, urgent CTA.', 'Wait — it does WHAT??', 'Curiosity', '⚡ Link in bio NOW', 90, 'Wait — it does WHAT?? 👀', '⚡ LINK IN BIO NOW ⚡'),
    D: base('Trust Builder', 'Full story, earn the CTA, feels genuine.', 'Honest review after 3 weeks...', 'Testimonial', 'Worth every penny — link in bio', 83, 'Honest review after 3 weeks', 'worth every penny 💙'),
  }
}

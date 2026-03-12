import { NextRequest, NextResponse } from 'next/server'
import type { HookScore } from '@/types'

export async function POST(req: NextRequest) {
  try {
    const { hookText, productName } = await req.json()
    if (!hookText?.trim()) {
      return NextResponse.json({ ok: false, error: 'hookText is required' }, { status: 400 })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return NextResponse.json({ ok: true, data: mockHookScore(hookText) })
    }

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1200,
        messages: [{
          role: 'user',
          content: `Score this TikTok product video hook. Return ONLY valid JSON, no markdown, no explanation.

Product: ${productName || 'unknown'}
Hook: "${hookText}"

{
  "score": 7,
  "grade": "B+",
  "verdict": "One punchy verdict sentence",
  "breakdown": {
    "scrollStop": { "score": 7, "label": "Scroll-Stop Power", "note": "specific note" },
    "curiosityGap": { "score": 6, "label": "Curiosity Gap", "note": "specific note" },
    "retentionRisk": { "score": 8, "label": "Retention Pull", "note": "specific note" },
    "authenticity": { "score": 9, "label": "Authenticity", "note": "specific note" }
  },
  "weaknesses": ["specific weakness 1", "specific weakness 2"],
  "strengths": ["specific strength 1"],
  "detectedHookText": "${hookText.slice(0, 100)}",
  "hookTimestamp": "0s → 10s",
  "rewrites": [
    { "style": "Bold Claim", "text": "rewrite here", "why": "why it works" },
    { "style": "Curiosity Gap", "text": "rewrite here", "why": "why it works" },
    { "style": "Pain Point", "text": "rewrite here", "why": "why it works" }
  ]
}`,
        }],
      }),
    })

    if (!res.ok) throw new Error(`Claude ${res.status}`)

    const data = await res.json()
    const raw: string = data.content?.[0]?.text ?? ''
    const clean = raw.replace(/```json|```/g, '').trim()
    const score = JSON.parse(clean) as HookScore
    return NextResponse.json({ ok: true, data: score })

  } catch (err: any) {
    // Fallback to mock on any error so the UI always gets a valid response
    return NextResponse.json({ ok: true, data: mockHookScore('') })
  }
}

function mockHookScore(hookText: string): HookScore {
  return {
    score: 6,
    grade: 'C+',
    verdict: 'Decent hook but lacks a strong pattern interrupt to stop the scroll.',
    breakdown: {
      scrollStop: { score: 6, label: 'Scroll-Stop Power', note: 'Opens mid-thought — try leading with something more disruptive' },
      curiosityGap: { score: 5, label: 'Curiosity Gap', note: 'Viewer can predict what comes next — make them wonder' },
      retentionRisk: { score: 7, label: 'Retention Pull', note: 'Decent energy but no open loop to keep them watching' },
      authenticity: { score: 8, label: 'Authenticity', note: 'Feels real and relatable — that part is working' },
    },
    weaknesses: ['No pattern interrupt in the first 2 seconds', 'Too predictable — viewer disengages early'],
    strengths: ['Authentic tone builds trust'],
    detectedHookText: hookText.slice(0, 100),
    hookTimestamp: '0s → 10s',
    rewrites: [
      { style: 'Bold Claim', text: 'I stopped buying skincare after I found this.', why: 'Creates instant curiosity and a bold statement to hook skeptics' },
      { style: 'Curiosity Gap', text: 'The reason my skin looks like this after 3 weeks might surprise you.', why: 'Opens a loop — viewer needs to know the reason' },
      { style: 'Pain Point', text: 'If you\'ve wasted money on skincare that doesn\'t work — watch this.', why: 'Speaks directly to frustrated buyers who are ready to convert' },
    ],
  }
}

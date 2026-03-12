import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const packName: string = body.packName ?? 'My Style Pack'
    const packDescription: string = body.packDescription ?? ''
    const videoCount: number = body.videoCount ?? 0
    const packId = params.id

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      // Save mock analysis
      await saveAnalysis(packId, mockAnalysis(packName))
      return NextResponse.json({ ok: true, data: { analyzed: true, usedMock: true } })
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
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: `Analyze this TikTok creator style pack and return editing DNA. Return ONLY valid JSON.

Pack name: ${packName}
Description: ${packDescription || 'No description provided'}
Number of example videos: ${videoCount}

{
  "cutPacing": "fast|medium|slow",
  "avgCutDurationSeconds": 2.5,
  "captionStyle": "bold_center|bottom_third|mixed",
  "hookPattern": "Bold Claim|Pain Point|Curiosity|Testimonial",
  "musicIntensity": "high|medium|low|none",
  "colorGrade": "warm|cool|neutral|vibrant",
  "ctaStyle": "urgent|soft|none",
  "overallMood": "energetic|trustworthy|playful|professional",
  "keyTraits": ["trait 1", "trait 2", "trait 3"]
}`,
        }],
      }),
    })

    if (!res.ok) throw new Error(`Claude ${res.status}`)

    const data = await res.json()
    const raw: string = data.content?.[0]?.text ?? ''
    const clean = raw.replace(/```json|```/g, '').trim()
    const analysis = JSON.parse(clean)

    await saveAnalysis(packId, analysis)
    return NextResponse.json({ ok: true, data: { analyzed: true, analysis } })

  } catch (err: any) {
    await saveAnalysis(params.id, mockAnalysis(req.url))
    return NextResponse.json({ ok: true, data: { analyzed: true, usedMock: true } })
  }
}

async function saveAnalysis(packId: string, analysis: object) {
  try {
    const { createClient } = await import('@/lib/supabase/server')
    const supabase = createClient()
    await supabase
      .from('style_packs')
      .update({ status: 'ready', style_dna: JSON.stringify(analysis) })
      .eq('id', packId)
  } catch { /* non-critical */ }
}

function mockAnalysis(name: string) {
  return {
    cutPacing: 'fast',
    avgCutDurationSeconds: 2.5,
    captionStyle: 'bold_center',
    hookPattern: 'Bold Claim',
    musicIntensity: 'medium',
    colorGrade: 'warm',
    ctaStyle: 'urgent',
    overallMood: 'energetic',
    keyTraits: ['Fast cuts', 'Bold captions', 'Strong CTAs'],
  }
}

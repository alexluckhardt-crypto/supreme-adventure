import { NextRequest } from 'next/server'
import { transcribeVideo, mockTranscript } from '@/services/ai/whisperTranscriber'
import { generateEditPlansFromTranscript, mockEditPlans } from '@/services/ai/transcriptEditPlanner'
import { buildCreatomateRender, submitCreatomateRender, pollCreatomateRender } from '@/services/video/creatomate'
import type { HookScore, RenderResult, ProcessResult } from '@/types'

export const maxDuration = 300
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      function send(step: number, message: string, done = false, payload: ProcessResult | null = null) {
        try {
          controller.enqueue(
            encoder.encode(JSON.stringify({ step, message, done, payload }) + '\n')
          )
        } catch { /* controller already closed */ }
      }

      try {
        const form = await req.formData()
        const videoUrl = form.get('videoUrl') as string | null
        const productName = (form.get('productName') as string | null) ?? 'Product'
        const productNotes = (form.get('productNotes') as string | null) ?? ''
        const stylePackName = (form.get('stylePackName') as string | null) ?? 'Default'
        const salesIntensity = parseInt((form.get('salesIntensity') as string | null) ?? '3', 10)
        const musicUrl = (form.get('musicUrl') as string | null) ?? null

        if (!videoUrl) {
          send(-1, 'No video URL received. Upload may have failed — check Supabase env vars.', true)
          controller.close()
          return
        }

        const openaiKey = process.env.OPENAI_API_KEY ?? null
        const anthropicKey = process.env.ANTHROPIC_API_KEY ?? null

        // ── Step 1: Whisper transcription ─────────────────────────────────
        send(0, '🎙️ Transcribing audio with Whisper...')
        let transcript = mockTranscript(productName)

        if (openaiKey) {
          try {
            transcript = await Promise.race([
              transcribeVideo(videoUrl, openaiKey),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Transcription timed out after 2 minutes')), 120_000)
              ),
            ])
            const demoCount = transcript.segments.filter(s => s.isDemoMoment).length
            send(1, `✅ Transcribed ${transcript.segments.length} segments — ${demoCount} demo moments protected`)
          } catch (err: any) {
            send(1, `⚠️ Whisper failed (${err.message?.slice(0, 60) ?? 'unknown'}) — using demo transcript`)
            transcript = mockTranscript(productName)
          }
        } else {
          send(1, '⚠️ No OPENAI_API_KEY — add it in Vercel env vars. Using demo transcript.')
        }

        // ── Step 1b: Auto hook score ───────────────────────────────────────
        let hookScore: HookScore | null = null
        if (anthropicKey && transcript.segments.length > 0) {
          try {
            let secs = 0
            const hookSegs = transcript.segments.filter(s => {
              if (secs >= 10) return false
              secs = s.end
              return true
            })
            const hookText = hookSegs.map(s => s.text).join(' ').trim()

            const hookRes = await fetch('https://api.anthropic.com/v1/messages', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': anthropicKey,
                'anthropic-version': '2023-06-01',
              },
              body: JSON.stringify({
                model: 'claude-haiku-4-5-20251001',
                max_tokens: 1000,
                messages: [{
                  role: 'user',
                  content: `Score this TikTok product video hook. Return ONLY valid JSON, no markdown.

Product: ${productName}
Hook: "${hookText}"

JSON schema:
{
  "score": 7,
  "grade": "B+",
  "verdict": "One punchy sentence",
  "breakdown": {
    "scrollStop": { "score": 7, "label": "Scroll-Stop Power", "note": "note" },
    "curiosityGap": { "score": 6, "label": "Curiosity Gap", "note": "note" },
    "retentionRisk": { "score": 8, "label": "Retention Pull", "note": "note" },
    "authenticity": { "score": 9, "label": "Authenticity", "note": "note" }
  },
  "weaknesses": ["weakness"],
  "strengths": ["strength"],
  "detectedHookText": "${hookText.slice(0, 100)}",
  "hookTimestamp": "0s → ${secs.toFixed(1)}s",
  "rewrites": [
    { "style": "Bold Claim", "text": "rewrite", "why": "reason" },
    { "style": "Curiosity Gap", "text": "rewrite", "why": "reason" },
    { "style": "Pain Point", "text": "rewrite", "why": "reason" }
  ]
}`,
                }],
              }),
            })

            if (hookRes.ok) {
              const hookData = await hookRes.json()
              const raw: string = hookData.content?.[0]?.text ?? ''
              const clean = raw.replace(/```json|```/g, '').trim()
              hookScore = JSON.parse(clean) as HookScore
            }
          } catch { /* hook score is non-critical — silently skip */ }
        }

        // ── Step 2: Claude edit plans ──────────────────────────────────────
        send(2, '✍️ Claude writing edit plans...')
        let variants = mockEditPlans(transcript, productName)

        if (anthropicKey) {
          try {
            variants = await generateEditPlansFromTranscript(
              transcript, stylePackName, productName, productNotes, salesIntensity
            )
            send(2, '✅ 4 variants generated — demo moments protected')
          } catch (err: any) {
            send(2, `⚠️ Claude error (${err.message?.slice(0, 60) ?? 'unknown'}) — using smart fallback`)
          }
        } else {
          send(2, '⚠️ No ANTHROPIC_API_KEY — using mock variants')
        }

        // ── Step 3: Creatomate render ──────────────────────────────────────
        let render: RenderResult = { rendered: false }

        if (process.env.CREATOMATE_API_KEY) {
          try {
            send(3, '🎬 Rendering video with Creatomate...')
            const activeVariant = variants.A
            const payload = buildCreatomateRender(
              videoUrl,
              activeVariant.cuts,
              activeVariant.captions,
              activeVariant.hookText,
              activeVariant.ctaText,
              productName,
              { musicUrl }
            )
            const renderId = await submitCreatomateRender(payload)
            const result = await pollCreatomateRender(renderId)
            render = {
              rendered: result.status === 'succeeded',
              url: result.url,
              error: result.error,
            }
            send(3, render.rendered ? '✅ Video rendered!' : `⚠️ Render failed: ${render.error}`)
          } catch (err: any) {
            render = { rendered: false, error: `Render error: ${err.message}` }
            send(3, `⚠️ Render failed: ${err.message?.slice(0, 60)}`)
          }
        } else {
          render = { rendered: false, error: 'Add CREATOMATE_API_KEY to Vercel env vars to enable rendering' }
          send(3, '⚠️ Skipping render — no CREATOMATE_API_KEY')
        }

        // ── Done ──────────────────────────────────────────────────────────
        const result: ProcessResult = {
          success: true,
          transcript,
          hookScore,
          variants,
          render,
        }
        send(4, '✅ Done!', true, result)

      } catch (err: any) {
        send(-1, `Unexpected error: ${err.message ?? 'unknown'}`, true)
      } finally {
        try { controller.close() } catch { /* already closed */ }
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-store',
      'X-Accel-Buffering': 'no',
    },
  })
}

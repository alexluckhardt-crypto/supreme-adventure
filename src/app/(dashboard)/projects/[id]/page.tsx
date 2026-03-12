'use client'

import { useState, useRef, useCallback } from 'react'
import type { ProcessResult, VariantKey, HookScore, EditVariant } from '@/types'

// ─── Constants ────────────────────────────────────────────────────────────────

const MUSIC_OPTIONS = [
  { id: 'none', label: 'No music' },
  { id: 'hype', label: 'High Energy Drop', url: 'https://cdn.creatomate.com/demo/music/energetic.mp3' },
  { id: 'chill', label: 'Smooth Chill', url: 'https://cdn.creatomate.com/demo/music/chill.mp3' },
  { id: 'upbeat', label: 'Upbeat Pop', url: 'https://cdn.creatomate.com/demo/music/upbeat.mp3' },
  { id: 'warm', label: 'Warm & Trustworthy', url: 'https://cdn.creatomate.com/demo/music/warm.mp3' },
]

const STEPS = [
  '🎙️ Transcribing',
  '✅ Transcript done',
  '✍️ Generating edits',
  '🎬 Rendering',
  '✅ Complete',
]

const VARIANT_KEYS: VariantKey[] = ['A', 'B', 'C', 'D']

// ─── Sub-components ────────────────────────────────────────────────────────────

function HookScoreBanner({ hs }: { hs: HookScore }) {
  const [open, setOpen] = useState(false)
  const color = hs.score >= 8 ? '#22c55e' : hs.score >= 6 ? '#f59e0b' : '#ef4444'

  return (
    <div style={{ background: 'var(--surface)', border: `1px solid ${color}40`, borderRadius: 12, padding: '14px 18px', marginBottom: 16 }}>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
        onClick={() => setOpen(o => !o)}
      >
        <div style={{ width: 52, height: 52, borderRadius: '50%', border: `3px solid ${color}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color, lineHeight: 1 }}>{hs.score}</div>
          <div style={{ fontSize: 9, color: 'var(--text3)' }}>/10</div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color }}>Hook Score: {hs.grade}</span>
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>{hs.hookTimestamp}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text2)', fontStyle: 'italic' }}>"{hs.verdict}"</div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text3)' }}>{open ? '▲ Less' : '▼ Details'}</div>
      </div>

      {open && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
            {Object.values(hs.breakdown).map(item => (
              <div key={item.label} style={{ background: 'var(--surface2)', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>{item.label}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: item.score >= 8 ? '#22c55e' : item.score >= 6 ? '#f59e0b' : '#ef4444' }}>{item.score}/10</span>
                </div>
                <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${item.score * 10}%`, background: item.score >= 8 ? '#22c55e' : item.score >= 6 ? '#f59e0b' : '#ef4444', borderRadius: 2 }} />
                </div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4, lineHeight: 1.3 }}>{item.note}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>3 Rewrites</div>
          {hs.rewrites.map((r, i) => (
            <div key={i} style={{ background: 'var(--surface2)', borderRadius: 8, padding: '10px 12px', marginBottom: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>{r.style}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 3 }}>"{r.text}"</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{r.why}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function VariantPanel({ variant, isActive }: { variant: EditVariant; isActive: boolean }) {
  const [activeTab, setActiveTab] = useState<'cuts' | 'captions'>('cuts')

  if (!isActive) return null

  return (
    <div>
      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {(['cuts', 'captions'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '7px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: 'none',
              background: activeTab === tab ? 'var(--accent)' : 'var(--surface2)',
              color: activeTab === tab ? '#fff' : 'var(--text3)',
              cursor: 'pointer',
            }}
          >
            {tab === 'cuts' ? '✂️ Cuts' : '💬 Captions'}
          </button>
        ))}
      </div>

      {activeTab === 'cuts' && (
        <div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
            {(variant.cuts ?? []).map((cut, i) => {
              const isDemo = cut.label.includes('demo') || cut.label.includes('PROTECTED')
              const dur = (cut.endSeconds - cut.startSeconds).toFixed(1)
              return (
                <div
                  key={i}
                  style={{
                    padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                    background: isDemo ? 'rgba(34,197,94,0.15)' : 'var(--surface2)',
                    border: `1px solid ${isDemo ? '#22c55e' : 'var(--border)'}`,
                    color: isDemo ? '#22c55e' : 'var(--text2)',
                  }}
                >
                  {isDemo ? '🔒 ' : ''}{cut.label.replace('_PROTECTED', '')} ({dur}s)
                </div>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text3)' }}>
            🟢 Green = demo protected · Total: {variant.totalDurationSeconds}s · Style match: {variant.styleMatchScore}%
          </div>
        </div>
      )}

      {activeTab === 'captions' && (
        <div>
          {(variant.captions ?? []).length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text3)', padding: '12px 0' }}>No captions for this variant</div>
          ) : (
            (variant.captions ?? []).map((cap, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', width: 72, flexShrink: 0, paddingTop: 2 }}>
                  {cap.startSeconds.toFixed(1)}s→{cap.endSeconds.toFixed(1)}s
                </div>
                <div style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{cap.text}</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{cap.style}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function ResultsStage({ result, onRegenerate }: { result: ProcessResult; onRegenerate: () => void }) {
  const [activeVariant, setActiveVariant] = useState<VariantKey>('A')

  const variant = result.variants?.[activeVariant]

  return (
    <div style={{ padding: '24px 32px', maxWidth: 900 }}>
      {/* Mock transcript warning */}
      {result.transcript?.usedMock && (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#f59e0b', marginBottom: 16 }}>
          ⚠️ Demo transcript used — Whisper transcription failed. Check your OPENAI_API_KEY in Vercel env vars, or the video may be too large.
        </div>
      )}

      {/* Hook score banner */}
      {result.hookScore && <HookScoreBanner hs={result.hookScore} />}

      {/* Variant selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {VARIANT_KEYS.map(key => {
          const v = result.variants?.[key]
          if (!v) return null
          return (
            <button
              key={key}
              onClick={() => setActiveVariant(key)}
              style={{
                flex: 1, padding: '10px 8px', borderRadius: 10, border: `2px solid ${activeVariant === key ? 'var(--accent)' : 'var(--border)'}`,
                background: activeVariant === key ? 'rgba(91,140,255,0.1)' : 'var(--surface)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 800, color: activeVariant === key ? 'var(--accent)' : 'var(--text)', marginBottom: 2 }}>{key}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600 }}>{v.variantName}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{v.styleMatchScore}% match</div>
            </button>
          )
        })}
      </div>

      {/* Variant detail */}
      {variant && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{variant.variantName}</div>
            <div style={{ fontSize: 13, color: 'var(--text3)' }}>{variant.strategy}</div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
            <div style={{ background: 'var(--surface2)', borderRadius: 8, padding: '8px 12px', flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Hook</div>
              <div style={{ fontSize: 13, color: 'var(--text)', fontStyle: 'italic' }}>"{variant.hookText}"</div>
              <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 2 }}>{variant.hookType}</div>
            </div>
            <div style={{ background: 'var(--surface2)', borderRadius: 8, padding: '8px 12px', flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>CTA</div>
              <div style={{ fontSize: 13, color: 'var(--text)' }}>{variant.ctaText}</div>
            </div>
          </div>
          <VariantPanel variant={variant} isActive={true} />
        </div>
      )}

      {/* Render result */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>🎬 Render</div>
        {result.render?.rendered && result.render.url ? (
          <div>
            <video src={result.render?.url} controls style={{ width: '100%', borderRadius: 8, marginBottom: 10 }} />
            <a
              href={result.render?.url ?? ''}
              download
              style={{ display: 'block', textAlign: 'center', padding: '10px', borderRadius: 8, background: 'var(--accent)', color: '#fff', fontWeight: 700, fontSize: 14, textDecoration: 'none' }}
            >
              ⬇️ Download MP4
            </a>
          </div>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--text3)' }}>
            {result.render?.error ?? 'Render not available'}
          </div>
        )}
      </div>

      <button
        onClick={onRegenerate}
        style={{ width: '100%', padding: '11px', borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text2)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
      >
        ↺ Start over
      </button>
    </div>
  )
}

function ProcessingStage({ step, message }: { step: number; message: string }) {
  return (
    <div style={{ padding: '40px 32px', maxWidth: 480 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 24 }}>Processing your video...</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {STEPS.map((label, i) => {
          const done = i < step
          const active = i === step
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done ? 'var(--accent)' : active ? 'rgba(91,140,255,0.15)' : 'var(--surface2)',
                border: `2px solid ${done ? 'var(--accent)' : active ? 'var(--accent)' : 'var(--border)'}`,
                fontSize: 12, color: done ? '#fff' : active ? 'var(--accent)' : 'var(--text3)', fontWeight: 700,
              }}>
                {done ? '✓' : i + 1}
              </div>
              <div style={{ fontSize: 13, color: active ? 'var(--text)' : done ? 'var(--text2)' : 'var(--text3)', fontWeight: active ? 600 : 400 }}>
                {active ? message : label}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function ProjectPage() {
  const [stage, setStage] = useState<'upload' | 'processing' | 'done'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [productName, setProductName] = useState('')
  const [selectedMusic, setSelectedMusic] = useState('none')
  const [step, setStep] = useState(0)
  const [stepMessage, setStepMessage] = useState('')
  const [result, setResult] = useState<ProcessResult | null>(null)
  const [uploadError, setUploadError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback((f: File) => {
    const ok = f.type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm|m4v)$/i.test(f.name)
    if (!ok) { setUploadError('Please upload a video file (MP4, MOV, etc.)'); return }
    setFile(f)
    setUploadError('')
  }, [])

  async function handleGenerate() {
    if (!file) return
    setStage('processing')
    setStep(0)
    setStepMessage('🎙️ Transcribing audio with Whisper...')
    setUploadError('')

    try {
      // Step 1: Get upload URL
      const urlRes = await fetch('/api/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, fileType: file.type || 'video/mp4' }),
      })
      const urlData = await urlRes.json()
      if (!urlData.ok) throw new Error(urlData.error ?? 'Failed to get upload URL')

      const { uploadUrl, publicUrl } = urlData.data

      // Step 2: Upload directly to Supabase
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: file,
      })
      if (!uploadRes.ok) throw new Error(`Upload failed (${uploadRes.status})`)

      // Step 3: Process
      const musicUrl = MUSIC_OPTIONS.find(m => m.id === selectedMusic)?.url ?? null
      const form = new FormData()
      form.append('videoUrl', publicUrl)
      form.append('productName', productName || file.name.replace(/\.[^.]+$/, ''))
      form.append('stylePackName', 'Default')
      form.append('salesIntensity', '3')
      if (musicUrl) form.append('musicUrl', musicUrl)

      const processRes = await fetch('/api/process-video', { method: 'POST', body: form })
      if (!processRes.body) throw new Error('No response stream')

      const reader = processRes.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const lines = decoder.decode(value).split('\n').filter(Boolean)
        for (const line of lines) {
          try {
            const msg = JSON.parse(line)
            setStep(Math.max(0, msg.step))
            setStepMessage(msg.message ?? '')
            if (msg.done && msg.payload) {
              setResult(msg.payload as ProcessResult)
              setStage('done')
            }
          } catch { /* partial JSON line — skip */ }
        }
      }

    } catch (err: any) {
      setStage('upload')
      setUploadError(err.message ?? 'Something went wrong. Please try again.')
    }
  }

  if (stage === 'processing') {
    return <ProcessingStage step={step} message={stepMessage} />
  }

  if (stage === 'done' && result) {
    return <ResultsStage result={result} onRegenerate={() => { setStage('upload'); setResult(null); setFile(null) }} />
  }

  // Upload stage
  return (
    <div style={{ padding: '32px', maxWidth: 560 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>New Project</h1>
      <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 28 }}>Upload your footage and ClipForge will edit it automatically.</p>

      {/* Product name */}
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
          Product Name
        </label>
        <input
          value={productName}
          onChange={e => setProductName(e.target.value)}
          placeholder="e.g. GlowSerum Pro"
          style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', fontSize: 14, boxSizing: 'border-box', outline: 'none' }}
        />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
        onClick={() => fileRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? 'var(--accent)' : file ? '#22c55e' : 'var(--border)'}`,
          borderRadius: 14, padding: '36px 24px', textAlign: 'center', cursor: 'pointer',
          background: dragging ? 'rgba(91,140,255,0.05)' : 'var(--surface)', marginBottom: 6,
          transition: 'border-color 0.15s',
        }}
      >
        <input ref={fileRef} type="file" accept="video/*,.mov,.mp4" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        <div style={{ fontSize: 32, marginBottom: 8 }}>{file ? '✅' : '🎬'}</div>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>
          {file ? file.name : 'Drop your video here'}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text3)' }}>
          {file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : 'MP4 or MOV · click to browse'}
        </div>
      </div>

      {uploadError && (
        <div style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#f87171', marginBottom: 14 }}>
          ⚠️ {uploadError}
        </div>
      )}

      {/* Music */}
      <div style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
          Background Music
        </label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {MUSIC_OPTIONS.map(m => (
            <button
              key={m.id}
              onClick={() => setSelectedMusic(m.id)}
              style={{
                padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
                background: selectedMusic === m.id ? 'var(--accent)' : 'var(--surface2)',
                color: selectedMusic === m.id ? '#fff' : 'var(--text3)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={handleGenerate}
        disabled={!file}
        style={{
          width: '100%', padding: '14px', borderRadius: 12, fontSize: 15, fontWeight: 700, border: 'none',
          background: file ? 'linear-gradient(135deg, var(--accent), var(--purple))' : 'var(--border)',
          color: '#fff', cursor: file ? 'pointer' : 'not-allowed',
          boxShadow: file ? '0 4px 20px rgba(91,140,255,0.4)' : 'none',
        }}
      >
        ✨ Generate Edit
      </button>
    </div>
  )
}

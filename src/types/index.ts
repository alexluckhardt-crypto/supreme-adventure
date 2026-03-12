// ─── Core types used across the entire app ───────────────────────────────────

export interface StylePack {
  id: string
  name: string
  description: string
  example_count: number
  exampleCount?: number   // alias used in some components
  status: 'draft' | 'ready'
  created_at?: string
}

export interface Cut {
  startSeconds: number
  endSeconds: number
  label: string
}

export interface Caption {
  text: string
  startSeconds: number
  endSeconds: number
  style: 'bold_center' | 'bottom_third' | 'top_bar'
  fontSize: number
  color: string
  outlineColor: string
}

export interface EditVariant {
  variantName: string
  strategy: string
  hookText: string
  hookType: string
  ctaText: string
  totalDurationSeconds: number
  styleMatchScore: number
  cuts: Cut[]
  captions: Caption[]
}

export interface AllVariants {
  A: EditVariant
  B: EditVariant
  C: EditVariant
  D: EditVariant
}

export interface TranscriptSegment {
  text: string
  start: number
  end: number
  isDemoMoment: boolean
}

export interface TranscriptResult {
  fullText: string
  segments: TranscriptSegment[]
  duration: number
  language: string
  usedMock?: boolean
}

export interface HookScoreBreakdownItem {
  score: number
  label: string
  note: string
}

export interface HookScore {
  score: number
  grade: string
  verdict: string
  breakdown: {
    scrollStop: HookScoreBreakdownItem
    curiosityGap: HookScoreBreakdownItem
    retentionRisk: HookScoreBreakdownItem
    authenticity: HookScoreBreakdownItem
  }
  weaknesses: string[]
  strengths: string[]
  detectedHookText: string
  hookTimestamp: string
  rewrites: Array<{ style: string; text: string; why: string }>
}

export interface RenderResult {
  rendered: boolean
  url?: string
  error?: string
}

export interface ProcessResult {
  success: boolean
  transcript: TranscriptResult
  hookScore: HookScore | null
  variants: AllVariants
  render: RenderResult
}

export type VariantKey = 'A' | 'B' | 'C' | 'D'

export interface ApiOk<T> { ok: true; data: T }
export interface ApiErr { ok: false; error: string }
export type ApiResponse<T> = ApiOk<T> | ApiErr

// ─── Legacy types (kept for backward compat with older files) ─────────────────

export interface Project {
  id: string
  name: string
  productName: string
  productNotes?: string
  stylePackId?: string
  salesIntensity: number
  status: 'draft' | 'generating' | 'generated' | 'exported'
  editOptions?: Record<string, any>
  createdAt?: string
}

export interface HookOption {
  id: string
  text: string
  type: HookType
  score: number
}

export type HookType = 'Bold Claim' | 'Pain Point' | 'Curiosity' | 'Testimonial' | 'Pattern Interrupt'

export type SalesIntensity = 1 | 2 | 3 | 4 | 5

export const SALES_INTENSITY_LABELS: Record<number, string> = {
  1: 'Soft',
  2: 'Gentle',
  3: 'Balanced',
  4: 'Assertive',
  5: 'Aggressive',
}

export interface GenerationVariant {
  key: VariantKey
  hookText: string
  hookType: HookType
  cuts: Cut[]
  captions: Caption[]
  strategy: string
  styleMatchScore: number
}

export interface StyleSignature {
  cutPacing: 'fast' | 'medium' | 'slow'
  avgCutDuration: number
  captionStyle: string
  hookPattern: string
  musicIntensity: 'high' | 'medium' | 'low' | 'none'
}

export interface StyleExample {
  url: string
  duration: number
}

export interface StyleProfile {
  packId: string
  signature: StyleSignature
  examples: StyleExample[]
}

export interface Transcript {
  fullText: string
  segments: TranscriptSegment[]
  duration: number
}

export interface EditPlan {
  variants: GenerationVariant[]
  selectedVariant: VariantKey
}

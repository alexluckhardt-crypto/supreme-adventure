import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  try {
    const { createClient } = await import('@/lib/supabase/server')
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ ok: true, data: [] })

    const { data, error } = await supabase
      .from('style_packs')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) return NextResponse.json({ ok: true, data: [] })
    return NextResponse.json({ ok: true, data: data ?? [] })
  } catch {
    return NextResponse.json({ ok: true, data: [] })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const name: string = body.name?.trim() ?? ''
    const description: string = body.description?.trim() ?? ''
    const exampleCount: number = body.exampleCount ?? 0

    if (!name) {
      return NextResponse.json({ ok: false, error: 'Pack name is required' }, { status: 400 })
    }

    const { createClient } = await import('@/lib/supabase/server')
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ ok: false, error: 'Not authenticated' }, { status: 401 })

    const { data, error } = await supabase
      .from('style_packs')
      .insert({ name, description, user_id: user.id, status: 'draft', example_count: exampleCount })
      .select()
      .single()

    if (error || !data) {
      return NextResponse.json({ ok: false, error: error?.message ?? 'Insert failed' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, data }, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message ?? 'Unknown error' }, { status: 500 })
  }
}

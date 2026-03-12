import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    const { fileName, fileType } = await req.json()

    if (!fileName || !fileType) {
      return NextResponse.json({ ok: false, error: 'fileName and fileType required' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceKey || !supabaseUrl.startsWith('https://')) {
      return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, serviceKey)
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path = `uploads/${Date.now()}_${safeName}`

    const { data, error } = await supabase.storage
      .from('raw-footage')
      .createSignedUploadUrl(path)

    if (error || !data) {
      return NextResponse.json({ ok: false, error: error?.message ?? 'Failed to create upload URL' }, { status: 500 })
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/raw-footage/${path}`

    return NextResponse.json({ ok: true, data: { uploadUrl: data.signedUrl, publicUrl, path } })
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message ?? 'Unknown error' }, { status: 500 })
  }
}

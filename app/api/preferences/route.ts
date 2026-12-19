import { NextRequest, NextResponse } from 'next/server'
import { admin, getAuthedUser } from '@/app/lib/serverSupabase'

async function preference(req: NextRequest) {
  const auth = await getAuthedUser(req)
  if (!auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const read = req.method === 'GET'
  const paused = read ? null : (await req.json().catch(() => null))?.paused
  if (!read && typeof paused !== 'boolean') return NextResponse.json({ error: '无效设置' }, { status: 400 })
  const table = admin.from('ambassadors')
  const query = read ? table.select('questions_paused')
    : table.update({ questions_paused: paused }).eq('id', auth.user.id).select('questions_paused')
  const { data, error } = await query.eq('id', auth.user.id).maybeSingle()
  if (error || !data) return NextResponse.json({ error: '设置不可用' }, { status: error ? 503 : 403 })
  return NextResponse.json({ paused: data.questions_paused }, { headers: { 'Cache-Control': 'no-store' } })
}
export { preference as GET, preference as POST }

import { NextRequest, NextResponse } from 'next/server'
import { ACCESS_COOKIE, getAccessToken } from '@/lib/access'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const token = getAccessToken(body?.password)
  if (!token) return NextResponse.json({ message: 'Wrong password' }, { status: 401 })

  const response = NextResponse.json({ ok: true })
  response.cookies.set(ACCESS_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // The host handles HTTPS and says so in this header; plain http://localhost has none
    secure: request.headers.get('x-forwarded-proto')?.startsWith('https') ?? false,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return response
}

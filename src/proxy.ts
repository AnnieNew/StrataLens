import { NextRequest, NextResponse } from 'next/server'
import { ACCESS_COOKIE, hasAccess } from '@/lib/access'

/** Show the password page in place of any page, keeping the address, until the visitor has access. */
export function proxy(request: NextRequest) {
  if (hasAccess(request.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next()
  const response = NextResponse.rewrite(new URL('/login', request.url))
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const config = {
  // API routes check access themselves, see refusePaidRequest
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|login$).*)'],
}

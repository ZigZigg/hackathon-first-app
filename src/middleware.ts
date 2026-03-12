import { NextRequest, NextResponse } from 'next/server'

const PUBLIC_PATHS = ['/auth/signin', '/api/auth']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public routes through without auth check
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // NextAuth v5 sets authjs.session-token in dev, __Secure-authjs.session-token in prod (HTTPS)
  const sessionToken =
    request.cookies.get('authjs.session-token') ??
    request.cookies.get('__Secure-authjs.session-token')

  if (!sessionToken) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/signin'
    url.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  // Skip Next.js internals and static files; match everything else
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

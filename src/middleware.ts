import { NextRequest, NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'

const intlMiddleware = createMiddleware({
  locales: ["en", "vi"],
  defaultLocale: "en",
})

// Các route cần xác thực
const privatePaths = ['/dashboard', '/admin', '/notifications']

export function middleware(req: NextRequest) {
  const accessToken = req.cookies.get('access_token')?.value
  const { pathname } = req.nextUrl

  // Kiểm tra nếu route có locale (VD: /en/profile, /vi/dashboard)
  const localePrefix = pathname.match(/^\/(en|vi)(?=\/|$)/)?.[0] ?? ''
  const pathWithoutLocale = pathname.slice(localePrefix.length)

  // Kiểm tra tính hợp lệ của JWT
  let isAuthenticated = false
  if (accessToken) {
    try {
      isAuthenticated = true
    } catch (error) {
      console.error("Invalid token:", error)
    }
  }

  // Nếu chưa đăng nhập và cố vào trang bảo mật -> Chuyển hướng về login
  if (privatePaths.some(path => pathWithoutLocale.startsWith(path)) && !isAuthenticated) {
    return NextResponse.redirect(new URL(`${localePrefix}/auth`, req.url))
  }

  return intlMiddleware(req) // Middleware xử lý đa ngôn ngữ
}

export const config = {
  matcher: [
    '/((?!api|_next|.*\\..*).*)',  // Bỏ qua API, static files, _next
    '/:locale(en|vi)/:path*',  // Xử lý route có locale
    '/dashboard/:path*',
    '/admin/:path*',
    '/profile/:path*',
    '/auth',
  ],
}

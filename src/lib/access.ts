import { createHmac, timingSafeEqual } from 'crypto'

/** One password shared by everyone trying the app. There are no accounts. */
export const ACCESS_COOKIE = 'stratalens_access'

const DEFAULT_DAILY_LIMIT = 100

function sign(password: string): string {
  return createHmac('sha256', password).update('stratalens-access').digest('hex')
}

/** The cookie value for a correct password, or null. */
export function getAccessToken(password: unknown): string | null {
  const expected = process.env.ACCESS_PASSWORD
  if (!expected || typeof password !== 'string') return null
  const token = sign(expected)
  return isSame(sign(password.trim()), token) ? token : null
}

/** Without a password set, the app is open in development and closed to everyone in production. */
export function hasAccess(cookie: string | undefined): boolean {
  const password = process.env.ACCESS_PASSWORD
  if (!password) return process.env.NODE_ENV !== 'production'
  return cookie !== undefined && isSame(cookie, sign(password))
}

function isSame(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

// Kept in memory, so a restart starts the count again. The spending cap on the Claude account is
// the real safety net; this stops one busy day from using all of it.
let usage = { day: '', count: 0 }

/** Count one paid request toward today's limit, shared by all users. False once it is used up. */
export function takeDailyRequest(now = new Date()): boolean {
  const day = now.toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' })
  if (usage.day !== day) usage = { day, count: 0 }
  const configured = Number.parseInt(process.env.DAILY_REQUEST_LIMIT ?? '', 10)
  const limit = Number.isNaN(configured) ? DEFAULT_DAILY_LIMIT : configured
  if (usage.count >= limit) return false
  usage.count++
  return true
}

/**
 * Why a request that would cost money must be refused, or null to go ahead.
 * API routes check this themselves: covering them in proxy.ts would cut uploads off at 10 MB.
 */
export function refusePaidRequest(
  cookie: string | undefined
): { status: number; message: string } | null {
  if (!hasAccess(cookie)) {
    return { status: 401, message: 'Please reload the page and enter the password again.' }
  }
  if (!takeDailyRequest()) {
    return {
      status: 429,
      message: "Today's limit for this test version has been reached. Please try again tomorrow.",
    }
  }
  return null
}

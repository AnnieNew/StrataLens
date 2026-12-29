import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken, hasAccess, takeDailyRequest } from '../access'

afterEach(() => vi.unstubAllEnvs())

describe('access', () => {
  it('lets in only the cookie made from the right password', () => {
    vi.stubEnv('ACCESS_PASSWORD', 'cedar')
    expect(getAccessToken('wrong')).toBeNull()
    expect(getAccessToken(undefined)).toBeNull()
    const token = getAccessToken(' cedar ')!
    expect(hasAccess(token)).toBe(true)
    expect(hasAccess(undefined)).toBe(false)
    expect(hasAccess('cedar')).toBe(false)

    vi.stubEnv('ACCESS_PASSWORD', 'changed')
    expect(hasAccess(token)).toBe(false)
  })

  it('is closed in production and open in development when no password is set', () => {
    vi.stubEnv('ACCESS_PASSWORD', '')
    vi.stubEnv('NODE_ENV', 'production')
    expect(hasAccess(undefined)).toBe(false)
    expect(getAccessToken('')).toBeNull()
    vi.stubEnv('NODE_ENV', 'development')
    expect(hasAccess(undefined)).toBe(true)
  })
})

describe('takeDailyRequest', () => {
  it('stops at the limit and starts again the next day in Vancouver', () => {
    vi.stubEnv('DAILY_REQUEST_LIMIT', '2')
    const evening = new Date('2026-12-30T05:00:00Z') // still the 29th
    expect(takeDailyRequest(evening)).toBe(true)
    expect(takeDailyRequest(evening)).toBe(true)
    expect(takeDailyRequest(evening)).toBe(false)
    expect(takeDailyRequest(new Date('2026-12-30T12:00:00Z'))).toBe(true)
  })
})

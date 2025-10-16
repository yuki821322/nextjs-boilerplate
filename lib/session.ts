// lib/session.ts
import crypto from 'crypto'

export const cookieName = 'session'
const SECRET = process.env.AUTH_COOKIE_SECRET || 'dev-secret-change-me'

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 7, // 7 days
}

export function signSession(payload: object) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifySession(token?: string | null) {
  if (!token) return null
  const [data, sig] = String(token).split('.')
  if (!data || !sig) return null
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  } catch { return null }
  try { return JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) } catch { return null }
}

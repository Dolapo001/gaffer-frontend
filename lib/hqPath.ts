/**
 * Where Gaffer HQ lives. NEXT_PUBLIC_HQ_PATH (for example /control-7f3k9) moves it off the guessable /hq: the
 * middleware serves the HQ pages at that address and answers /hq with "page not found". Unset (local development),
 * HQ stays at /hq. Only letters, digits, - and _ are allowed; anything else falls back to /hq.
 */
const raw = (process.env.NEXT_PUBLIC_HQ_PATH ?? '').trim().replace(/^\/+|\/+$/g, '')

export const HQ_BASE = /^[A-Za-z0-9_-]+$/.test(raw) ? `/${raw}` : '/hq'

/** Whether HQ has been moved to a secret address. */
export const HQ_HIDDEN = HQ_BASE !== '/hq'

/** A link inside HQ, e.g. hqHref('/users') */
export const hqHref = (path = '') => `${HQ_BASE}${path}`

/** Whether a browser path is an HQ page. */
export const isHqPath = (pathname: string) => pathname === HQ_BASE || pathname.startsWith(`${HQ_BASE}/`)

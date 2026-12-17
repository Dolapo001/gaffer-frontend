/** Facts about the site that several pages repeat (legal pages, sharing previews, sitemap). */

export const SITE_NAME = 'Gaffer'
export const SITE_URL = 'https://www.the-gaffer.com.ng'
export const SITE_TAGLINE = 'Fantasy football for the league you play in'
export const SITE_DESCRIPTION = 'Pick a squad from your community tournament and score as the real match is played.'

/** Where people write for help (accounts, payments, matches, their data). NEXT_PUBLIC_SUPPORT_EMAIL overrides it. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@the-gaffer.com.ng'

/** General enquiries and partnerships. NEXT_PUBLIC_HELLO_EMAIL overrides it. */
export const HELLO_EMAIL = process.env.NEXT_PUBLIC_HELLO_EMAIL?.trim() || 'hello@the-gaffer.com.ng'

export const LEGAL_UPDATED = '15 October 2026'

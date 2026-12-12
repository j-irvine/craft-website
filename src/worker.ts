// The website's Worker: serves the embed script, the public instructor list, and a preview page.
// A cron re-reads the instructor sheet every 5 minutes and keeps the client-safe list in KV.

import { BANNER_JS, PRICING_JS, SCHEDULE_JS, WIDGET_JS } from './generated/widget'
import { keepSchedule, servedSchedule, withOrigin } from './schedule-cache'
import { arketaBookingUrl, arketaSessions, buildInstructors, candidateEmails, photoNames, forLocation, photoLinks, LOCATIONS, offeredSpecialties, type Location, type SheetResult } from './instructors'
import { parseServiceAccount, readSheet, readSheetValues } from './google'
import { bannerFor, isPriceSet, nyToday, parseContent, pricesFor, type Content } from './content'
import { DEFAULT_CONTENT } from './content-defaults'
import { cardIssues, fetchServiceHosts, findMismatches, offeredTypes, type HostNames, type ServiceHosts } from './arketa'
import { EMPTY_STATE, nextAlerts, sendEmail, type AlertState } from './alerts'
import { syncPhotos, type PhotoCounts } from './photos'
import { previewPage } from './preview'
import { bySoonest, fetchSoonest, soonestDue, usableSoonest, type StoredSoonest } from './availability'
import PLACEHOLDER from '../assets/placeholder.jpg'

export interface Env {
  DATA: KVNamespace
  /** Service account key JSON (secret). The sheet is shared with its email as Viewer. */
  GOOGLE_SERVICE_ACCOUNT: string
  /** The responses sheet's id, from its URL (secret, so it stays out of this public repo). */
  SHEET_ID: string
  SHEET_TAB: string
  /** The website-photos Drive folder's id (secret), shared with the service account as Viewer. Optional. */
  PHOTOS_FOLDER_ID?: string
  /** Resend key that can send email (secret). With ALERT_EMAIL, staff are emailed when the sheet and Arketa disagree. */
  RESEND_API_KEY?: string
  /** Who gets those emails (secret, comma-separated), so addresses stay out of this public repo. */
  ALERT_EMAIL?: string
  /** The owners' prices and banner sheet (src/content.ts), shared with the same service account as Viewer. */
  CONTENT_SHEET_ID?: string
  /** Cloudflare Images, to shrink the class schedule's instructor photos (wrangler.jsonc "images"). */
  IMAGES?: ImagesBinding
}

interface Stored extends SheetResult {
  updatedAt: string
}

interface Status {
  updatedAt: string | null
  /** How many disagreements between the sheet and Arketa the last run found (emailed to staff). */
  mismatches?: number
  lastError: string | null
  lastErrorAt: string | null
  /** The latest run: when it started, the step it reached, and when it finished (null while running or if it was cut off). */
  lastRun?: { startedAt: string; step: string; finishedAt: string | null; photos?: PhotoCounts | 'no folder set' }
}

const json = (body: unknown, maxAge = 60) =>
  new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': `public, max-age=${maxAge}`,
    },
  })

export async function refresh(env: Env): Promise<void> {
  const status: Status = (await env.DATA.get<Status>('status', 'json')) ?? { updatedAt: null, lastError: null, lastErrorAt: null }
  // Each run says when it started and where it got to, and how many photos it found (counts only: file
  // names are emails). Two status writes a run; the account is on Workers Paid, well inside KV's limits.
  const run = { startedAt: new Date().toISOString(), step: 'sheet', finishedAt: null as string | null }
  await env.DATA.put('status', JSON.stringify({ ...status, lastRun: run }))
  const step = (name: string) => {
    run.step = name
  }
  let photoCounts: PhotoCounts | 'no folder set' | undefined = env.PHOTOS_FOLDER_ID ? undefined : 'no folder set'
  try {
    const sa = parseServiceAccount(env.GOOGLE_SERVICE_ACCOUNT)
    if (!sa) throw new Error('GOOGLE_SERVICE_ACCOUNT is missing or not a service account key')
    const rows = await readSheet(sa, env.SHEET_ID, env.SHEET_TAB)
    let photos = new Map<string, string>()
    let photoErrors: string[] = []
    if (env.PHOTOS_FOLDER_ID) {
      step('photos')
      // Photos never hold up the list: a failure here shows as a warning, and cards keep the placeholder.
      try {
        ;({ photos, errors: photoErrors, counts: photoCounts } = await syncPhotos(env.DATA, sa, env.PHOTOS_FOLDER_ID, photoLinks(rows), candidateEmails(rows), photoNames(rows)))
      } catch (e) {
        photoErrors = [`Photos: ${String(e)}`]
      }
    }
    step('arketa')
    // Which instructors offer privates and duets, for their booking tabs. A failure keeps the last good copy.
    const { hosts, names, errors: arketaErrors } = await fetchServiceHosts()
    const previousHosts = (await env.DATA.get<ServiceHosts>('arketaHosts', 'json')) ?? {}
    const mergedHosts = { ...previousHosts, ...hosts }
    if (JSON.stringify(mergedHosts) !== JSON.stringify(previousHosts)) await env.DATA.put('arketaHosts', JSON.stringify(mergedHosts))
    const previousNames = (await env.DATA.get<HostNames>('arketaNames', 'json')) ?? {}
    // A complete read replaces the names, so instructors who left Arketa stop matching; a partial one adds to them.
    const mergedNames = arketaErrors.length ? { ...previousNames, ...names } : names
    if (JSON.stringify(mergedNames) !== JSON.stringify(previousNames)) await env.DATA.put('arketaNames', JSON.stringify(mergedNames))
    step('availability')
    // Who can be booked soonest, to order the cards (owners, 3 Nov 2026). Every 15 minutes, not every run.
    // A studio that fails keeps its last good read; the list falls back to alphabetical once that's 6 hours old.
    const storedSoonest = await env.DATA.get<StoredSoonest>('arketaSoonest', 'json')
    let availabilityErrors: string[] = []
    if (soonestDue(storedSoonest)) {
      try {
        const now = new Date()
        const { soonest, errors } = await fetchSoonest(mergedHosts, now)
        availabilityErrors = errors
        const next: StoredSoonest = { ...storedSoonest }
        for (const [l, times] of Object.entries(soonest)) next[l as Location] = { readAt: now.toISOString(), times }
        await env.DATA.put('arketaSoonest', JSON.stringify(next))
      } catch (e) {
        availabilityErrors = [`Arketa availability: ${String(e)}`]
      }
    }
    step('list')
    const result = await buildInstructors(rows, photos, mergedNames)
    result.warnings.push(...photoErrors.map((message) => ({ row: 0, message })))
    result.warnings.push(...arketaErrors.map((message) => ({ row: 0, message })))
    // The order just falls back to alphabetical, so this is only logged; /api/status shows when it was last read.
    if (availabilityErrors.length) console.error('availability', availabilityErrors)
    // KV's free tier allows 1,000 writes a day; only write when something changed.
    const previous = await env.DATA.get<Stored>('instructors', 'json')
    const same = previous && JSON.stringify([previous.instructors, previous.warnings]) === JSON.stringify([result.instructors, result.warnings])
    if (!same) await env.DATA.put('instructors', JSON.stringify({ ...result, updatedAt: new Date().toISOString() } satisfies Stored))
    step('alerts')
    const mismatches = findMismatches(result.instructors, mergedHosts, mergedNames)
    const photosRead = Boolean(env.PHOTOS_FOLDER_ID) && photoErrors.length === 0
    await alertStaff(env, [...mismatches, ...cardIssues(result.instructors, photosRead)], arketaErrors.length > 0, photosRead)
    await env.DATA.put('status', JSON.stringify({ ...status, mismatches: mismatches.length, lastError: null, lastRun: { ...run, step: 'done', finishedAt: new Date().toISOString(), photos: photoCounts } }))
  } catch (e) {
    const at = new Date().toISOString()
    await env.DATA.put('status', JSON.stringify({ ...status, lastError: String(e), lastErrorAt: at, lastRun: { ...run, finishedAt: at, photos: photoCounts } }))
    throw e
  }
}

interface StoredContent extends Content {
  readAt: string
}

/** Reads the prices and banner sheet into KV, writing only when something changed. A failure keeps the last copy. */
export async function refreshContent(env: Env): Promise<void> {
  if (!env.CONTENT_SHEET_ID) return
  try {
    const sa = parseServiceAccount(env.GOOGLE_SERVICE_ACCOUNT)
    if (!sa) throw new Error('GOOGLE_SERVICE_ACCOUNT is missing or not a service account key')
    const [prices, banner] = await Promise.all([readSheetValues(sa, env.CONTENT_SHEET_ID, 'Prices'), readSheetValues(sa, env.CONTENT_SHEET_ID, 'Banner')])
    const content = parseContent(prices, banner)
    // A sheet that reads as empty is more likely a mistake than a wish for no prices: keep what's showing.
    if (!content.prices.length) throw new Error('the Prices tab has no prices')
    const previous = await env.DATA.get<StoredContent>('content', 'json')
    const same = previous && JSON.stringify({ ...previous, readAt: '' }) === JSON.stringify({ ...content, readAt: '' })
    if (!same) await env.DATA.put('content', JSON.stringify({ ...content, readAt: new Date().toISOString() } satisfies StoredContent))
    if ((await env.DATA.get('content:error')) !== null) await env.DATA.delete('content:error')
  } catch (e) {
    console.error('content', String(e))
    await env.DATA.put('content:error', JSON.stringify({ error: String(e), at: new Date().toISOString() }))
  }
}

/** The sheet's last good copy, or what the site showed when this was built. */
async function currentContent(env: Env): Promise<Content> {
  return (await env.DATA.get<StoredContent>('content', 'json')) ?? DEFAULT_CONTENT
}

/** Emails staff about disagreements between the sheet and Arketa (src/alerts.ts). Never fails the run. */
async function alertStaff(env: Env, mismatches: ReturnType<typeof findMismatches>, readFailed: boolean, photosRead: boolean) {
  try {
    const previous = (await env.DATA.get<AlertState>('alerts', 'json')) ?? EMPTY_STATE
    // Put there by the "Send alerts now" GitHub action, for the whole list at once.
    const sendNow = (await env.DATA.get('alerts:send-now')) !== null
    const { state, email } = nextAlerts(previous, mismatches, readFailed, new Date(), Boolean(env.RESEND_API_KEY && env.ALERT_EMAIL), sendNow, (key) => !photosRead && key.startsWith('photo:'))
    // Saved only once the email is sent, so a failed send is tried again next run.
    if (email) await sendEmail(env.RESEND_API_KEY!, env.ALERT_EMAIL!, email)
    if (JSON.stringify(state) !== JSON.stringify(previous)) await env.DATA.put('alerts', JSON.stringify(state))
    if (sendNow && email) await env.DATA.delete('alerts:send-now')
  } catch (e) {
    console.error('alerts', e)
  }
}

const isLocation = (s: string | null): s is Location => s !== null && s in LOCATIONS

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 })

    if (url.pathname === '/find-your-person.js') {
      return new Response(WIDGET_JS, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
      })
    }

    // Prices and the banner from the owners' sheet (src/content.ts). A minute's cache, so a sale starts within
    // a minute of midnight on its first day.
    if (url.pathname === '/pricing.js') {
      return new Response(PRICING_JS, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
      })
    }
    // The top bar's script carries today's message, so the bar is there (or not) without a second request.
    if (url.pathname === '/banner.js') {
      const banner = bannerFor(await currentContent(env), nyToday())
      return new Response(`self.__craftBanner=${JSON.stringify(banner).replace(/</g, '\\u003c')};\n${BANNER_JS}`, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' },
      })
    }
    if (url.pathname === '/api/prices') {
      const set = url.searchParams.get('set')
      if (!isPriceSet(set)) return json({ error: 'unknown set' })
      return json({ groups: pricesFor(await currentContent(env), set, nyToday()) })
    }
    if (url.pathname === '/api/banner') {
      return json(bannerFor(await currentContent(env), nyToday()))
    }

    // The group class schedule. Served at once from the last read (edge cache, else KV) and re-read from
    // Arketa in the background when that's over a minute old (src/schedule-cache.ts).
    if (url.pathname === '/class-schedule.js') {
      return new Response(SCHEDULE_JS, {
        headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
      })
    }
    if (url.pathname === '/api/schedule') {
      const location = url.searchParams.get('location')
      if (!isLocation(location)) return json({ error: 'location must be park-slope or uws' })
      try {
        return json(withOrigin(await servedSchedule(env, ctx, location), url.origin), 30)
      } catch (e) {
        console.error('schedule', String(e))
        return new Response(JSON.stringify({ error: 'schedule unavailable' }), { status: 502, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } })
      }
    }

    const schedulePhoto = /^\/schedule-photos\/([0-9a-f]{16})\.jpg$/.exec(url.pathname)
    if (schedulePhoto) {
      const data = await env.DATA.get(`sphoto:${schedulePhoto[1]}`, 'arrayBuffer')
      if (!data) return new Response('Not found', { status: 404 })
      return new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*' } })
    }

    const font = /^\/fonts\/(kk-topo|trio-grotesk-bold)\.woff2$/.exec(url.pathname)
    if (font) {
      // Uploaded once with scripts/upload-fonts.sh: the brand fonts stay out of this public repo.
      const data = await env.DATA.get(`font:${font[1]}`, 'arrayBuffer')
      if (!data) return new Response('Not found', { status: 404 })
      return new Response(data, {
        headers: { 'content-type': 'font/woff2', 'cache-control': 'public, max-age=31536000', 'access-control-allow-origin': '*' },
      })
    }

    // Cards without a photo yet (owners' choice, Oct 30: the studio's socks shot).
    if (url.pathname === '/placeholder.jpg') {
      return new Response(PLACEHOLDER, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } })
    }

    const photo = /^\/photos\/([0-9a-f]{12}-[\w-]{1,40}\.jpg)$/.exec(url.pathname)
    if (photo) {
      const data = await env.DATA.get(`photo:${photo[1]}`, 'arrayBuffer')
      if (!data) return new Response('Not found', { status: 404 })
      // Each version has its own name, so it can be cached for good.
      return new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' } })
    }

    if (url.pathname === '/api/instructors') {
      const location = url.searchParams.get('location')
      if (!isLocation(location)) return json({ error: 'location must be park-slope or uws' })
      const stored = await env.DATA.get<Stored>('instructors', 'json')
      const hosts = (await env.DATA.get<ServiceHosts>('arketaHosts', 'json')) ?? {}
      const names = (await env.DATA.get<HostNames>('arketaNames', 'json')) ?? {}
      const soonest = usableSoonest(await env.DATA.get<StoredSoonest>('arketaSoonest', 'json'), location)
      // Only instructors with an open time here, soonest first (owners, 3 and 11 Nov 2026); everyone,
      // alphabetically, without a recent read.
      const here = bySoonest(stored ? forLocation(stored.instructors, location) : [], soonest)
      // Only the tabs an instructor teaches here. None (not set up here in Arketa) says to email the studio;
      // null (Arketa's instructors never read) falls back to Arketa's picker.
      const known = Object.keys(names).length > 0
      const sessions = (host: string | null) => (host ? arketaSessions(location, host, offeredTypes(hosts, location, host)) : known ? [] : null)
      return json({
        location: LOCATIONS[location],
        specialties: offeredSpecialties(here),
        // Booking any instructor at this studio, and each instructor's own times here.
        // Arketa's page where the client picks any instructor, and the calendars for any instructor.
        booking: arketaBookingUrl(location, null),
        sessions: arketaSessions(location, null),
        // Each instructor's own calendars here.
        instructors: here.map(({ locations: _, arketaHost, ...i }) => ({ ...i, sessions: sessions(arketaHost) })),
      })
    }

    if (url.pathname === '/api/status') {
      const stored = await env.DATA.get<Stored>('instructors', 'json')
      const status = await env.DATA.get<Status>('status', 'json')
      return json(
        {
          updatedAt: stored?.updatedAt ?? null,
          shown: stored ? Object.fromEntries(Object.keys(LOCATIONS).map((l) => [l, forLocation(stored.instructors, l as Location).length])) : null,
          sheetWarnings: stored?.warnings ?? [],
          arketaMismatches: status?.mismatches ?? null,
          alertsEmail: Boolean(env.RESEND_API_KEY && env.ALERT_EMAIL),
          lastError: status?.lastError ?? null,
          lastErrorAt: status?.lastErrorAt ?? null,
          lastRun: status?.lastRun ?? null,
          // When each studio's open times were last read for the card order (times themselves aren't shown).
          // The prices and banner sheet: when it was last read, rows it couldn't use, and the last failure.
          content: {
            readAt: (await env.DATA.get<StoredContent>('content', 'json'))?.readAt ?? null,
            warnings: (await env.DATA.get<StoredContent>('content', 'json'))?.warnings ?? [],
            error: await env.DATA.get('content:error', 'json'),
          },
          availabilityReadAt: Object.fromEntries(Object.entries((await env.DATA.get<StoredSoonest>('arketaSoonest', 'json')) ?? {}).map(([l, v]) => [l, v?.readAt ?? null])),
        },
        0,
      )
    }

    if (url.pathname === '/preview') {
      const location = url.searchParams.get('location')
      return new Response(previewPage(isLocation(location) ? location : 'park-slope', url.origin, undefined, '', url.searchParams.get('booking') === 'panel'), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
      })
    }

    return new Response('Not found', { status: 404 })
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(refresh(env))
    ctx.waitUntil(refreshContent(env))
    // A fresh copy of each schedule in KV every 15 minutes, so a visitor never waits on Arketa.
    if (new Date(_event.scheduledTime).getUTCMinutes() % 15 < 5) ctx.waitUntil(keepSchedule(env))
  },
} satisfies ExportedHandler<Env>

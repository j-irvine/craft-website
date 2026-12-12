// Prices and the banner, from the owners' "Craft website: prices and banner" sheet (11 Dec 2026: "so we can
// easily update other parts of our website, especially our prices, which could be updated for a sale, and the
// announcement banner"). They replace Showit's static pricing canvases, which the owners could only change by
// editing each canvas, and the announcement bar at the very top of the page (above the header), which the
// owners switched on and off by hand. The cron reads the sheet every 5 minutes into KV; which sale or
// banner is running is decided when a page asks, so one starts at midnight New York time on its first day.
//
// Prices tab, one row per price in the order shown: Website section, Group heading, Title, Line 1, Line 2,
// Button, Button link, Sale line 1, Sale line 2, Sale link, Sale starts, Sale ends, Note under the group, Hide.
// Banner tab (the top announcement bar): Message, Link, Starts, Ends, Hide.
// Headers are matched by their text, so columns can move. Put *stars* around words for italics.

export const PRICE_SETS = {
  'park-slope-classes': 'Park Slope classes',
  'uws-classes': 'UWS classes',
  'park-slope-privates': 'Park Slope privates',
  'uws-privates': 'UWS privates',
  'sound-bath': 'Sound Bath',
} as const
export type PriceSet = keyof typeof PRICE_SETS
export const isPriceSet = (s: string | null): s is PriceSet => s !== null && s in PRICE_SETS

interface Sale {
  lines: [string, string]
  link: string
  starts: string | null
  ends: string | null
}

export interface PriceRow {
  set: PriceSet
  group: string
  title: string
  lines: [string, string]
  button: string
  link: string
  sale: Sale | null
  note: string
}

export interface BannerRow {
  message: string
  link: string
  starts: string | null
  ends: string | null
}

export interface Content {
  prices: PriceRow[]
  banner: BannerRow[]
  /** Rows the website couldn't use, with why (shown on /api/status). */
  warnings: string[]
}

/** What a pricing embed shows: groups in order, each with its items. */
export interface PriceGroup {
  heading: string
  items: { title: string; lines: string[]; button: string; link: string }[]
  note: string
}

const TZ = 'America/New_York'

/** Today in New York, as YYYY-MM-DD. */
export const nyToday = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: TZ })

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v)).trim()
const ticked = (v: unknown) => v === true || /^(true|yes|x|✓|✔)$/i.test(text(v))

/** A sheet date (a serial number, or text someone typed) as YYYY-MM-DD; null when blank or unreadable. */
export function sheetDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    // Serial numbers count days from 30 Dec 1899 (a fraction is the time of day).
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86_400_000).toISOString().slice(0, 10)
  }
  const s = text(v)
  if (!s) return null
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s)
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`
  // "Sat Dec 20, 2026", "December 20, 2026": read at noon UTC so it stays on its day.
  const t = Date.parse(`${s.replace(/^[A-Za-z]{3},?\s+(?=[A-Za-z])/, '')} 12:00 UTC`)
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10)
}

/** Whether a dated row is running today (both days included). A row with no dates at all isn't dated. */
const running = (starts: string | null, ends: string | null, today: string) => (!starts || starts <= today) && (!ends || today <= ends)

function columns(header: unknown[]): (name: string) => number {
  const names = header.map((h) => text(h).toLowerCase())
  return (name) => names.indexOf(name.toLowerCase())
}

const SET_BY_LABEL = new Map(Object.entries(PRICE_SETS).map(([id, label]) => [label.toLowerCase(), id as PriceSet]))

export function parseContent(priceRows: unknown[][], bannerRows: unknown[][]): Content {
  const warnings: string[] = []
  const prices: PriceRow[] = []
  if (priceRows.length) {
    const col = columns(priceRows[0])
    const at = (row: unknown[], name: string) => (col(name) >= 0 ? row[col(name)] : undefined)
    const get = (row: unknown[], name: string) => text(at(row, name))
    if (col('website section') < 0) warnings.push('Prices: no "Website section" column')
    priceRows.slice(1).forEach((row, i) => {
      const rowNo = i + 2
      // A blank row (its Hide checkbox reads FALSE, so look past that) or a hidden one.
      if (!row.some((c, j) => j !== col('hide') && typeof c !== 'boolean' && text(c))) return
      if (ticked(at(row, 'hide'))) return
      const set = SET_BY_LABEL.get(get(row, 'website section').toLowerCase())
      if (!set) {
        warnings.push(`Prices row ${rowNo}: "${get(row, 'website section')}" isn't a website section`)
        return
      }
      const lines: [string, string] = [get(row, 'line 1'), get(row, 'line 2')]
      if (!get(row, 'title') && !lines[0] && !lines[1]) {
        warnings.push(`Prices row ${rowNo}: no title or lines`)
        return
      }
      const saleLines: [string, string] = [get(row, 'sale line 1'), get(row, 'sale line 2')]
      const saleLink = get(row, 'sale link')
      const starts = sheetDate(at(row, 'sale starts'))
      const ends = sheetDate(at(row, 'sale ends'))
      let sale: Sale | null = null
      if (saleLines[0] || saleLines[1] || saleLink) {
        if (!starts && !ends) warnings.push(`Prices row ${rowNo}: the sale has no dates, so it isn't shown`)
        else sale = { lines: saleLines, link: saleLink, starts, ends }
      }
      prices.push({ set, group: get(row, 'group heading'), title: get(row, 'title'), lines, button: get(row, 'button'), link: get(row, 'button link'), sale, note: get(row, 'note under the group') })
    })
  }
  const banner: BannerRow[] = []
  if (bannerRows.length) {
    const col = columns(bannerRows[0])
    const at = (row: unknown[], name: string) => (col(name) >= 0 ? row[col(name)] : undefined)
    bannerRows.slice(1).forEach((row) => {
      const message = text(at(row, 'message'))
      if (!message || ticked(at(row, 'hide'))) return
      banner.push({
        message,
        link: text(at(row, 'link')),
        starts: sheetDate(at(row, 'starts')),
        ends: sheetDate(at(row, 'ends')),
      })
    })
  }
  return { prices, banner, warnings }
}

/** One section's prices as they show today: sales that are running replace their rows' lines and link. */
export function pricesFor(content: Content, set: PriceSet, today: string): PriceGroup[] {
  const groups: PriceGroup[] = []
  let last: PriceGroup | null = null
  for (const row of content.prices) {
    if (row.set !== set) continue
    const sale = row.sale && running(row.sale.starts, row.sale.ends, today) ? row.sale : null
    const lines = row.lines.map((l, i) => sale?.lines[i] || l).filter(Boolean)
    const item = { title: row.title, lines, button: row.button, link: sale?.link || row.link }
    // Rows in a row with the same heading share a group; a heading starts a new one each time it changes.
    if (!last || last.heading.toLowerCase() !== row.group.toLowerCase()) {
      last = { heading: row.group, items: [], note: '' }
      groups.push(last)
    }
    last.items.push(item)
    if (!last.note && row.note) last.note = row.note
  }
  return groups
}

/**
 * The top bar today: a dated message that's running (the one that started latest), else the first everyday one;
 * null when nothing is running (then the bar isn't there at all).
 */
export function bannerFor(content: Content, today: string): { message: string; link: string } | null {
  const dated = content.banner
    .filter((b) => (b.starts || b.ends) && running(b.starts, b.ends, today))
    .sort((a, b) => (b.starts ?? '').localeCompare(a.starts ?? ''))
  const pick = dated[0] ?? content.banner.find((b) => !b.starts && !b.ends)
  if (!pick) return null
  return { message: pick.message, link: pick.link }
}

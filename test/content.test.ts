import { describe, expect, it } from 'vitest'
import { bannerFor, nyToday, parseContent, pricesFor, sheetDate } from '../src/content'
import { DEFAULT_CONTENT } from '../src/content-defaults'

const H = ['Website section', 'Group heading', 'Title', 'Line 1', 'Line 2', 'Button', 'Button link', 'Sale line 1', 'Sale line 2', 'Sale link', 'Sale starts', 'Sale ends', 'Note under the group', 'Hide']
// 46376 is 20 Dec 2026 as a sheet serial number; 46380 is 24 Dec.
const rows = [
  H,
  ['Park Slope classes', '', 'Intro offer', '3 classes for $75', '', 'Buy now', 'https://a/intro', '', '', '', '', '', '', false],
  ['Park Slope classes', 'Packs', '', '5 classes', '$42/class', 'Buy now', 'https://a/5', '', '$35/class', 'https://a/5-sale', 46376, 46380, '*All packs expire in 6 months*', false],
  ['Park Slope classes', 'Packs', '', '10 classes', '$40/class', 'Buy now', 'https://a/10', '', '', '', '', '', '', true],
  ['UWS classes', 'Packs', '', '5 classes', '$42/class', 'Buy now', 'https://a/uws5', '', '', '', '', '', '', false],
  ['Nowhere', '', 'Oops', '', '', '', '', '', '', '', '', '', '', false],
]

describe('sheetDate', () => {
  it('reads serial numbers and typed dates', () => {
    expect(sheetDate(46376)).toBe('2026-12-20')
    expect(sheetDate('12/20/2026')).toBe('2026-12-20')
    expect(sheetDate('2026-12-20')).toBe('2026-12-20')
    expect(sheetDate('Sun Dec 20, 2026')).toBe('2026-12-20')
    expect(sheetDate('')).toBeNull()
  })
})

describe('pricesFor', () => {
  const content = parseContent(rows, [])
  it('groups rows, hides ticked ones, and reports rows it cannot place', () => {
    const groups = pricesFor(content, 'park-slope-classes', '2026-12-11')
    expect(groups.map((g) => [g.heading, g.items.length, g.note])).toEqual([['', 1, ''], ['Packs', 1, '*All packs expire in 6 months*']])
    expect(content.warnings).toEqual(['Prices row 6: "Nowhere" isn\'t a website section'])
  })
  it('shows a sale only on its days, both included', () => {
    const item = (day: string) => pricesFor(content, 'park-slope-classes', day)[1].items[0]
    expect(item('2026-12-19')).toMatchObject({ lines: ['5 classes', '$42/class'], link: 'https://a/5' })
    expect(item('2026-12-20')).toMatchObject({ lines: ['5 classes', '$35/class'], link: 'https://a/5-sale' })
    expect(item('2026-12-24').lines[1]).toBe('$35/class')
    expect(item('2026-12-25').lines[1]).toBe('$42/class')
  })
  it('ignores a sale with no dates, and says so', () => {
    const c = parseContent([H, ['Sound Bath', 'Sound Bath', '', '$50/event', '', '', '', '$40/event', '', '', '', '', '', false]], [])
    expect(pricesFor(c, 'sound-bath', '2026-12-11')[0].items[0].lines).toEqual(['$50/event'])
    expect(c.warnings[0]).toMatch(/no dates/)
  })
  it('has every section of the site in its built-in copy', () => {
    for (const set of ['park-slope-classes', 'uws-classes', 'park-slope-privates', 'uws-privates', 'sound-bath'] as const)
      expect(pricesFor(DEFAULT_CONTENT, set, '2026-12-11').length).toBeGreaterThan(0)
    expect(DEFAULT_CONTENT.warnings).toEqual([])
  })
})

describe('bannerFor', () => {
  const B = ['Message', 'Link', 'Starts', 'Ends', 'Hide']
  const c = parseContent([], [
    B,
    ['Everyday', 'https://craftpilates.com/app', '', '', false],
    ['Holiday sale', 'https://sale', '12/20/2026', '12/24/2026', false],
    ['Last-day flash', '', '12/24/2026', '12/24/2026', false],
    ['Hidden', '', '', '', true],
  ])
  it('shows the everyday message, a dated one on its days, the latest start winning', () => {
    expect(bannerFor(c, '2026-12-19')).toEqual({ message: 'Everyday', link: 'https://craftpilates.com/app' })
    expect(bannerFor(c, '2026-12-20')).toEqual({ message: 'Holiday sale', link: 'https://sale' })
    expect(bannerFor(c, '2026-12-24')).toEqual({ message: 'Last-day flash', link: '' })
  })
  it('is empty when nothing is running', () => {
    expect(bannerFor(parseContent([], [B]), '2026-12-11')).toBeNull()
    expect(bannerFor(parseContent([], [B, ['Only Saturday', '', '12/20/2026', '12/20/2026', false]]), '2026-12-21')).toBeNull()
  })
})

describe('blank rows', () => {
  it('skips blank rows whose Hide box reads FALSE', () => {
    const P = ['Website section', 'Group heading', 'Title', 'Line 1', 'Hide']
    const c = parseContent([P, ['Sound Bath', '', 'Sound Bath', '$50', false], ['', '', '', '', false], [null, '', '', '', 'FALSE']], [])
    expect(c.warnings).toEqual([])
    expect(c.prices).toHaveLength(1)
  })
})

describe('nyToday', () => {
  it('uses New York time', () => {
    expect(nyToday(new Date('2026-12-20T04:30:00Z'))).toBe('2026-12-19')
    expect(nyToday(new Date('2026-12-20T05:30:00Z'))).toBe('2026-12-20')
  })
})

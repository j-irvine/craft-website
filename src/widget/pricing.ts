// "Prices": one of the website's pricing sections (group classes per studio, privates per studio, Sound Bath),
// from the owners' sheet (src/content.ts), in place of the static Showit canvases they had to edit by hand.
// It copies those canvases' look, measured from the live site on 11 Dec 2026: Trio Grotesk Bold capitals,
// rust titles, burgundy prices, sage "Buy now" links with a line under them, peach lines between groups. Desktop
// is laid out on Showit's 1200 px canvas, phones on its 320 px mobile canvas (Showit scales that to the screen).
// Showit holds one line, in an Embed Code box as wide as the canvas:
//   <script src="https://…/pricing.js" data-set="park-slope-classes"></script>

import { fontFaces } from './styles'
import { richText, growShowitSection } from './rich'

interface PriceGroup {
  heading: string
  items: { title: string; lines: string[]; button: string; link: string }[]
  note: string
}

const PRICING_CSS = `
:host {
  --rust: #b54826; --burgundy: #762826; --sage: #87a37b; --forest: #485c3d; --peach: #e59d6d;
  --font: 'TrioGroteskBold', 'Craft Trio Grotesk', 'Trio Grotesk', 'Helvetica Neue', Arial, sans-serif;
  display: block; container-type: inline-size; font-family: var(--font); font-weight: 400;
  text-transform: uppercase; text-align: center; -webkit-font-smoothing: antialiased;
}
* { box-sizing: border-box; margin: 0; }
p, h3 { font-weight: 400; }
.pr { padding: 94px 0 80px; }
:host([data-set='sound-bath']) .pr { padding-top: 74px; }
:host([data-set='sound-bath']) .gh { margin-bottom: 8px; }
.gh, .t { color: var(--rust); font-size: 16px; line-height: 1.4; }
.gh { margin-bottom: 18px; }
.t { margin-bottom: 2.6px; }
.l { color: var(--burgundy); font-size: 12px; line-height: 1.4; }
.items { display: flex; justify-content: center; }
.it { width: 193px; display: flex; flex-direction: column; align-items: center; }
/* Buttons in a row line up, whatever the lines above them, as on the canvases. */
.l { margin-bottom: auto; }
.n1 .it { width: 360px; }
.n2 .it { width: 282px; }
.n3 .it { width: 223px; }
.b {
  display: inline-block; margin-top: 24px; padding: 0 4.5px 6px; border-bottom: 1px solid var(--sage);
  color: var(--sage); font-size: 12px; line-height: 1.4; text-decoration: none; transition: color .5s;
}
.b:hover { color: var(--forest); }
.note { margin: 55px auto -11px; color: var(--rust); font-size: 12px; line-height: 1.4; }
.sep { width: 750px; max-width: 100%; height: 1px; margin: 76px auto 70px; background: var(--peach); }

/* Showit's mobile canvas (320 px, scaled to the phone). */
@container (max-width: 599px) {
  .pr { padding: 47px 0; }
  :host([data-set='sound-bath']) .pr { padding-top: 45px; }
  .gh { font-size: 12px; margin-bottom: 32px; }
  .n1 .gh, :host([data-set='sound-bath']) .gh { margin-bottom: 10px; }
  .items { flex-wrap: wrap; row-gap: 34px; width: 280px; max-width: 100%; margin: 0 auto; }
  .it, .n1 .it, .n2 .it, .n3 .it { width: 50%; }
  .n1 .it { width: 100%; }
  .t { font-size: 10px; margin-bottom: 5px; }
  /* Prices that each have their own title (1, 5 and 10 sessions) stack, with bigger titles. */
  .stack .items { row-gap: 35px; }
  .stack .it, .n1 .it { width: 100%; }
  .stack .t, .n1 .t { font-size: 12px; margin-bottom: 2px; }
  .l { font-size: 8px; }
  .b { margin-top: 16px; padding: 0 3px 4.5px; font-size: 9px; }
  .note { margin: 42px auto 0; font-size: 8px; }
  .sep { width: 224px; margin: 44px auto; }
}
`

/** "Start membership" sits on two lines, as on the canvases; short buttons ("Buy now") on one. */
const buttonText = (s: string) => (s.includes('\n') || s.length <= 12 ? richText(s) : richText(s.replace(/ (?=\S+$)/, '\n')))

class Pricing extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' })

  connectedCallback() {
    if (this.root.childNodes.length) return
    this.root.innerHTML = `<style>${PRICING_CSS}</style><div class="pr" aria-busy="true"></div>`
    void this.load()
  }

  private async load() {
    try {
      const inline = this.getAttribute('data-json')
      const groups = inline
        ? (JSON.parse(inline) as PriceGroup[])
        : ((await (await fetch(`${this.getAttribute('data-api')}/api/prices?set=${encodeURIComponent(this.getAttribute('data-set') ?? '')}`)).json()) as { groups: PriceGroup[] }).groups
      this.render(groups ?? [])
    } catch {
      // Nothing to show: the section stays empty rather than showing wrong prices.
    }
    growShowitSection()
  }

  private render(groups: PriceGroup[]) {
    const box = this.root.querySelector('.pr') as HTMLElement
    box.removeAttribute('aria-busy')
    box.innerHTML = groups
      .map((g) => {
        const n = g.items.length
        const stack = !g.heading && n >= 3 && g.items.every((i) => i.title)
        return `<section class="g n${Math.min(n, 4)}${stack ? ' stack' : ''}">
          ${g.heading ? `<h3 class="gh">${richText(g.heading)}</h3>` : ''}
          <div class="items">${g.items
            .map(
              (i) => `<div class="it">
                ${i.title ? `<p class="t">${richText(i.title)}</p>` : ''}
                ${i.lines.length ? `<p class="l">${i.lines.map(richText).join('<br>')}</p>` : ''}
                ${i.button && i.link ? `<a class="b" href="${encodeURI(i.link).replace(/"/g, '%22')}" target="_blank" rel="noopener">${buttonText(i.button)}</a>` : ''}
              </div>`,
            )
            .join('')}</div>
          ${g.note ? `<p class="note">${richText(g.note)}</p>` : ''}
        </section>`
      })
      .join('<div class="sep" role="separator"></div>')
  }
}

if (!customElements.get('craft-pricing')) customElements.define('craft-pricing', Pricing)

const script = document.currentScript as HTMLScriptElement | null
if (script?.src) {
  const api = new URL(script.src).origin
  // Trio Grotesk is on every Showit page already (TrioGroteskBold); this copy is only for pages without it.
  if (!document.getElementById('craft-fonts')) {
    const style = document.createElement('style')
    style.id = 'craft-fonts'
    style.textContent = fontFaces(api)
    document.head.append(style)
  }
  const el = document.createElement('craft-pricing')
  el.setAttribute('data-set', script.dataset.set ?? 'park-slope-classes')
  el.setAttribute('data-api', api)
  // In a plain <div>: Showit only grows an auto-height canvas around an embed that holds an iframe or a div.
  const box = document.createElement('div')
  box.append(el)
  script.after(box)
}

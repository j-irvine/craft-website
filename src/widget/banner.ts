// The announcement bar at the very top of every page, above the header (owners, 12 Dec 2026: "an announcement
// one we put on the top"). It last ran in November ("Try our new app!"): a rust strip, 40 px on a computer and
// about 38 px on a phone, with one line of cream letter-spaced capitals in the middle. The message, its link and
// the days it runs come from the Banner tab of the owners' sheet (src/content.ts).
//
// It sits in an Embed Code box in its own site canvas at the top of the pages (the canvas keeps its rust colour
// in Showit):
//   <script src="https://…/banner.js"></script>
// The Worker puts today's message at the top of the script (self.__craftBanner), so it shows with no second
// request. When nothing is running, the script hides its whole canvas, so the page starts at the header as if
// the bar weren't there.

import { fontFaces } from './styles'
import { richText, growShowitSection } from './rich'

type Banner = { message: string; link: string } | null

const BANNER_CSS = `
:host {
  --cream: #ffe5c8;
  display: flex; align-items: center; justify-content: center; height: 100%; container-type: inline-size;
  font-family: 'TrioGroteskBold', 'Craft Trio Grotesk', 'Trio Grotesk', 'Helvetica Neue', Arial, sans-serif;
  text-transform: uppercase; -webkit-font-smoothing: antialiased;
}
.msg { margin: 0; padding: 4px 0; font-weight: 400; color: var(--cream); font-size: 10px; line-height: 1.4; letter-spacing: .1em; text-align: center; }
a { color: inherit; text-decoration: none; }
a:hover { opacity: .8; }
/* Showit's mobile canvas (320 px wide, scaled to the phone). */
@container (max-width: 400px) {
  .msg { font-size: 8px; letter-spacing: .08em; }
}
`

class BannerBar extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' })

  connectedCallback() {
    if (this.root.childNodes.length) return
    this.root.innerHTML = `<style>${BANNER_CSS}</style><p class="msg"></p>`
  }

  show(banner: Banner) {
    const msg = this.root.querySelector('.msg') as HTMLElement
    if (!banner?.message) return
    const text = richText(banner.message)
    if (!banner.link) msg.innerHTML = text
    else {
      // The studio's own pages open in the same tab; anything else (the booking site) in a new one.
      let own = false
      try {
        own = new URL(banner.link, location.href).hostname.replace(/^www\./, '') === location.hostname.replace(/^www\./, '')
      } catch {
        // Not a full address: open it as written.
      }
      const href = encodeURI(banner.link).replace(/"/g, '%22')
      msg.innerHTML = own ? `<a href="${href}">${text}</a>` : `<a href="${href}" target="_blank" rel="noopener">${text}</a>`
    }
  }
}

if (!customElements.get('craft-banner')) customElements.define('craft-banner', BannerBar)

const script = document.currentScript as HTMLScriptElement | null
if (script?.src) {
  const api = new URL(script.src).origin
  // The Showit canvas the bar sits in; a page without one (a preview) hides only the bar.
  const canvas = (script.closest('.sb') as HTMLElement | null) ?? null
  const hide = () => {
    if (canvas) canvas.style.display = 'none'
    else el.style.display = 'none'
  }
  if (!document.getElementById('craft-fonts')) {
    const style = document.createElement('style')
    style.id = 'craft-fonts'
    style.textContent = fontFaces(api)
    document.head.append(style)
  }
  const el = document.createElement('craft-banner') as BannerBar
  el.style.height = '100%'
  const box = document.createElement('div')
  box.style.height = '100%'
  box.append(el)
  script.after(box)

  const show = (banner: Banner) => {
    if (!banner?.message) return hide()
    if (canvas) canvas.style.display = ''
    el.show(banner)
    growShowitSection()
  }
  const w = window as unknown as { __craftBanner?: Banner }
  if (w.__craftBanner !== undefined) show(w.__craftBanner)
  else {
    // The script came without today's message (an old copy): hide the bar until the answer says otherwise.
    hide()
    fetch(`${api}/api/banner`)
      .then((r) => r.json() as Promise<Banner>)
      .then(show)
      .catch(() => undefined)
  }
}

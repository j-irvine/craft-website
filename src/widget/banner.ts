// "Banner": the strip under the hero with one short message ("New to Craft Pilates? Try 3 reformer classes for
// $75"), from the owners' sheet (src/content.ts), so a sale or event can run on set days. It copies the strips
// on the live site (11 Dec 2026), which come in two looks: data-look="forest" (default; the group classes
// pages: mint capitals, centred, linking to that studio's offer) and data-look="sage" (the home page: forest
// capitals, letter-spaced, left-aligned, no link). The canvas keeps its colour in Showit; this is only the text,
// in an Embed Code box where the text box was:
//   <script src="https://…/banner.js" data-link="park-slope"></script>

import { fontFaces } from './styles'
import { richText } from './rich'

const BANNER_CSS = `
:host {
  --mint: #c0caaf; --forest: #485c3d;
  display: flex; align-items: center; height: 100%; container-type: inline-size;
  font-family: 'TrioGroteskBold', 'Craft Trio Grotesk', 'Trio Grotesk', 'Helvetica Neue', Arial, sans-serif;
  text-transform: uppercase; -webkit-font-smoothing: antialiased;
}
.msg { flex: 1; margin: 0; font-weight: 400; color: var(--mint); font-size: 12px; line-height: 18px; text-align: center; }
a { color: inherit; text-decoration: none; }
a:hover { opacity: .8; }
:host([data-look='sage']) .msg { color: var(--forest); font-size: 14px; line-height: 1.4; letter-spacing: .08em; text-align: left; }
/* Showit's mobile canvas (320 px wide, scaled to the phone): the text box is under 300 px wide there. */
@container (max-width: 400px) {
  .msg { font-size: 9px; line-height: 13.5px; }
  :host([data-look='sage']) .msg { font-size: 9px; line-height: 1.4; }
}
`

class Banner extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' })

  connectedCallback() {
    if (this.root.childNodes.length) return
    this.root.innerHTML = `<style>${BANNER_CSS}</style><p class="msg"></p>`
    void this.load()
  }

  private async load() {
    const msg = this.root.querySelector('.msg') as HTMLElement
    try {
      const inline = this.getAttribute('data-json')
      const link = this.getAttribute('data-link') ?? 'none'
      const banner = (
        inline ? JSON.parse(inline) : await (await fetch(`${this.getAttribute('data-api')}/api/banner?link=${encodeURIComponent(link)}`)).json()
      ) as { message: string; link: string } | null
      if (!banner?.message) return
      const text = richText(banner.message)
      msg.innerHTML = banner.link ? `<a href="${encodeURI(banner.link).replace(/"/g, '%22')}" target="_blank" rel="noopener">${text}</a>` : text
    } catch {
      // Nothing running, or no answer: the strip stays as it is, without words.
    }
  }
}

if (!customElements.get('craft-banner')) customElements.define('craft-banner', Banner)

const script = document.currentScript as HTMLScriptElement | null
if (script?.src) {
  const api = new URL(script.src).origin
  if (!document.getElementById('craft-fonts')) {
    const style = document.createElement('style')
    style.id = 'craft-fonts'
    style.textContent = fontFaces(api)
    document.head.append(style)
  }
  const el = document.createElement('craft-banner')
  el.setAttribute('data-api', api)
  el.setAttribute('data-link', script.dataset.link ?? 'none')
  if (script.dataset.look) el.setAttribute('data-look', script.dataset.look)
  el.style.height = '100%'
  const box = document.createElement('div')
  box.style.height = '100%'
  box.append(el)
  script.after(box)
}

// Small helpers shared by the pricing and banner embeds.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Text from the owners' sheet as HTML: *stars* make italics, and a new line in a cell is a new line. */
export const richText = (s: string) =>
  esc(s)
    .replace(/\*([^*\n]+)\*/g, '<i>$1</i>')
    .replace(/\r?\n/g, '<br>')

/**
 * Showit grows an auto-height canvas to fit its embed, but picks which embeds to watch when the page starts,
 * before this script has drawn anything (the class schedule's launch bug, 14 Nov 2026). Asking its engine (S5)
 * to look again makes it follow the embed. Elsewhere S5 isn't there and this does nothing.
 */
export function growShowitSection() {
  try {
    ;(window as unknown as { S5?: { initDynamicContentTracking?: () => void } }).S5?.initDynamicContentTracking?.()
  } catch {
    // Not on Showit, or its engine changed: the embed still shows, in the canvas's set height.
  }
}

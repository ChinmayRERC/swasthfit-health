// Lets the voice coach see and operate whatever screen is open, the way a screen reader would:
// list the visible controls by their accessible names, then tap, type, scroll or go back.

/** Controls the coach may operate. The voice panel itself is excluded so the coach cannot end its own call by mistake. */
const CONTROLS = 'a[href], button, [role="button"], [role="tab"], [role="link"], input, select, textarea, summary'
const SKIP = '.voice-panel, .voice-fab'

/** Words that mean a tap could lose data: the coach must ask the user and pass confirmed: true. */
const RISKY = /\b(delete|remove|clear|reset|erase|discard|sign ?out|log ?out|trash)\b/i

function visible(el: Element): boolean {
  if (el.closest(SKIP)) return false
  const h = el as HTMLElement
  if (h.hidden || h.closest('[hidden], [aria-hidden="true"]')) return false
  const s = getComputedStyle(h)
  return s.display !== 'none' && s.visibility !== 'hidden' && h.getClientRects().length > 0
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

/** A label's own words, without the text of a dropdown or field nested inside it. */
function labelText(label: HTMLLabelElement): string {
  const copy = label.cloneNode(true) as HTMLElement
  copy.querySelectorAll('select, input, textarea').forEach((c) => c.remove())
  return copy.textContent ?? ''
}

/** Accessible name, roughly as a screen reader computes it. */
export function nameOf(el: Element): string {
  const h = el as HTMLElement
  const byIds = h.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(' ')
  const labels = 'labels' in h ? Array.from((h as HTMLInputElement).labels ?? []).map(labelText).join(' ') : ''
  return clean(h.getAttribute('aria-label') || byIds || labels || (h instanceof HTMLInputElement && h.type !== 'button' && h.type !== 'submit' ? '' : h.innerText || h.textContent) ||
    h.getAttribute('title') || h.getAttribute('placeholder') || (h as HTMLInputElement).value).slice(0, 80)
}

function kind(el: Element): string {
  const h = el as HTMLElement
  const role = h.getAttribute('role')
  if (role) return role
  if (h instanceof HTMLAnchorElement) return 'link'
  if (h instanceof HTMLSelectElement) return 'dropdown'
  if (h instanceof HTMLTextAreaElement) return 'text box'
  if (h instanceof HTMLInputElement) return h.type === 'checkbox' || h.type === 'radio' ? h.type : h.type === 'submit' || h.type === 'button' ? 'button' : 'text box'
  return h.tagName === 'SUMMARY' ? 'expander' : 'button'
}

function controls(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(CONTROLS)).filter(visible)
}

/** A compact description of the current screen for the model. */
export function readScreen() {
  const main = document.querySelector('main') ?? document.body
  const items = controls().map((el, i) => {
    const h = el as HTMLInputElement
    const state = h.disabled ? 'disabled' : h.type === 'checkbox' || h.type === 'radio' ? (h.checked ? 'checked' : 'unchecked')
      : el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' ? 'selected'
      : h instanceof HTMLSelectElement ? `value: ${h.selectedOptions[0]?.textContent ?? ''}; options: ${Array.from(h.options).map((o) => o.text).join(', ').slice(0, 300)}`
      : 'value' in h && kind(el) === 'text box' ? `value: "${h.value.slice(0, 60)}"` : ''
    return { i, kind: kind(el), name: nameOf(el), ...(state && { state }), ...(el.closest('nav') && { inNav: true }) }
  }).filter((c) => c.name || c.kind === 'text box')
  const text = clean((main as HTMLElement).innerText).slice(0, 2500)
  return {
    path: location.pathname + location.search,
    title: clean(main.querySelector('h1, h2')?.textContent),
    headings: Array.from(main.querySelectorAll('h1, h2, h3')).filter(visible).map((h) => clean(h.textContent)).slice(0, 20),
    alerts: Array.from(document.querySelectorAll('[role="alert"]')).filter(visible).map((a) => clean(a.textContent)),
    controls: items.slice(0, 120),
    text,
  }
}

/** Finds a control by its number from readScreen, or by name: exact match first, then the best partial match. */
function find(target: { index?: number; name?: string }, filter: (el: HTMLElement) => boolean = () => true): HTMLElement | string {
  const list = controls()
  if (target.index != null) return list[target.index] ?? `No control number ${target.index}. Call read_screen again.`
  const want = clean(target.name).toLowerCase()
  if (!want) return 'Say which control: give its name or number.'
  const candidates = list.filter(filter).map((el) => ({ el, name: nameOf(el).toLowerCase() })).filter((c) => c.name)
  const hit = candidates.find((c) => c.name === want) ??
    candidates.find((c) => c.name.startsWith(want)) ??
    candidates.find((c) => c.name.includes(want)) ??
    candidates.find((c) => want.split(' ').every((w) => c.name.includes(w)))
  return hit?.el ?? `Nothing named "${target.name}" on this screen. Call read_screen to see what is there.`
}

export function tap(target: { index?: number; name?: string; confirmed?: boolean }) {
  const el = find(target)
  if (typeof el === 'string') return { ok: false, error: el }
  const name = nameOf(el)
  if (RISKY.test(name) && !target.confirmed)
    return { ok: false, needsConfirmation: true, error: `"${name}" can delete data. Ask the user to confirm, then call tap again with confirmed: true.` }
  if ((el as HTMLButtonElement).disabled) return { ok: false, error: `"${name}" is disabled right now.` }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.focus({ preventScroll: true })
  el.click()
  return { ok: true, tapped: name }
}

/** Types into a text box or picks an option in a dropdown, in a way React's onChange notices. */
export function typeInto(target: { index?: number; name?: string; text: string }) {
  const el = find(target, (e) => e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement)
  if (typeof el === 'string') return { ok: false, error: el }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.focus({ preventScroll: true })
  if (el instanceof HTMLSelectElement) {
    const want = clean(target.text).toLowerCase()
    const opt = Array.from(el.options).find((o) => o.text.toLowerCase() === want || o.value.toLowerCase() === want) ??
      Array.from(el.options).find((o) => o.text.toLowerCase().includes(want))
    if (!opt) return { ok: false, error: `No option "${target.text}". Options: ${Array.from(el.options).map((o) => o.text).join(', ')}` }
    setValue(el, opt.value, HTMLSelectElement.prototype)
    return { ok: true, chose: opt.text }
  }
  setValue(el, target.text, el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype)
  return { ok: true, typed: target.text, into: nameOf(el) }
}

function setValue(el: HTMLElement, value: string, proto: object) {
  // React tracks the last value it saw; set it through the native setter so the change event is not swallowed.
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export function scroll(direction: string) {
  const by = Math.round(window.innerHeight * 0.8)
  if (direction === 'top') window.scrollTo({ top: 0, behavior: 'smooth' })
  else if (direction === 'bottom') window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  else window.scrollBy({ top: direction === 'up' ? -by : by, behavior: 'smooth' })
  return { ok: true }
}

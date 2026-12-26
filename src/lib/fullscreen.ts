// Full screen for the camera coach. It always covers the app's menus (this works on every phone), and where the
// browser allows it, it also hides the browser's own bars. iPhones allow only the first part for web pages.
import { useCallback, useEffect, useRef, useState } from 'react'

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void }
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }

const browserFullscreen = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null

/** Resolves true if the browser went full screen. Browsers refuse unless it follows a tap, so false is normal. */
function requestBrowser(): Promise<boolean> {
  const el = document.documentElement as FsEl
  try {
    if (el.requestFullscreen) return el.requestFullscreen({ navigationUI: 'hide' }).then(() => true, () => false)
    if (el.webkitRequestFullscreen) { void el.webkitRequestFullscreen(); return Promise.resolve(true) } // older Safari: no answer
  } catch { /* not allowed here */ }
  return Promise.resolve(false)
}

function exitBrowser() {
  if (!browserFullscreen()) return
  const d = document as FsDoc
  try { void Promise.resolve(d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()).catch(() => {}) } catch { /* already left */ }
}

/** auto: go full screen as soon as the screen opens. */
export function useFullscreen(auto: boolean) {
  const [on, setOn] = useState(false)
  const ours = useRef(false) // we put the browser in full screen, so leaving it (Esc, Android back) also leaves ours

  const enter = useCallback(() => {
    setOn(true)
    if (!browserFullscreen()) void requestBrowser().then((ok) => { if (ok) ours.current = true })
  }, [])
  const exit = useCallback(() => {
    setOn(false)
    if (ours.current) { ours.current = false; exitBrowser() }
  }, [])

  useEffect(() => {
    if (auto) enter()
    return () => { if (ours.current) { ours.current = false; exitBrowser() } } // leaving the screen
  }, [auto, enter])

  useEffect(() => {
    const onChange = () => { if (!browserFullscreen() && ours.current) { ours.current = false; setOn(false) } }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  useEffect(() => {
    if (!on) return
    const root = document.documentElement
    root.classList.add('is-immersive')
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !browserFullscreen()) exit() }
    window.addEventListener('keydown', onKey)
    return () => { root.classList.remove('is-immersive'); window.removeEventListener('keydown', onKey) }
  }, [on, exit])

  /** Call from a tap (e.g. Start camera): if full screen is on but the browser refused earlier, try again now. */
  const retry = useCallback(() => { if (on && !browserFullscreen()) enter() }, [on, enter])

  return { on, enter, exit, toggle: () => (on ? exit() : enter()), retry }
}

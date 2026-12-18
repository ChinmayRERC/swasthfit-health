// Floating SwasthFit agent (Gemini Live). Lives in the app layout so a conversation keeps going while the coach opens
// other pages; tells the coach which screen is open after every route change.
import { useEffect, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { useSession } from '../lib/supabase'
import { noteScreen, setVoiceNavigator, startVoice, stopVoice, subscribeVoice, toggleMute, voiceSnapshot } from '../lib/voice'

const LABEL = { off: '', connecting: 'Connecting…', listening: 'Listening', speaking: 'Speaking', reconnecting: 'Reconnecting…', error: 'Stopped' }

export default function VoiceCoach() {
  const navigate = useNavigate()
  const signedIn = !!useSession()
  const v = useSyncExternalStore(subscribeVoice, voiceSnapshot)
  const { pathname, search } = useLocation()
  useEffect(() => { setVoiceNavigator((path) => { void navigate(path) }) }, [navigate])
  useEffect(() => { noteScreen(pathname + search) }, [pathname, search])

  if (!signedIn)
    return pathname === '/coach' ? null : (
      <button type="button" className="voice-fab btn-primary" onClick={() => navigate('/coach')} aria-label="Sign in to talk to the AI coach">
        <Icon name="mic" /> <span>Sign in to talk</span>
      </button>
    )
  const live = v.state !== 'off' && v.state !== 'error'
  if (pathname === '/coach') return null // the coach page shows the whole conversation itself

  if (!live && v.state !== 'error')
    return (
      <button type="button" className="voice-fab btn-primary" onClick={startVoice} aria-label="Talk to the AI coach, hands-free">
        <Icon name="mic" /> <span>Talk to coach</span>
      </button>
    )

  return (
    <section className="voice-panel card" aria-label="Voice coach" aria-live="polite">
      <header style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className={`voice-dot ${v.state}`} aria-hidden />
        <b style={{ flex: 1 }}>{v.muted && live ? 'Muted' : LABEL[v.state]}{v.camera && ' · camera'}</b>
        {live && v.mode === 'voice' && (
          <button type="button" onClick={toggleMute} aria-pressed={v.muted} aria-label={v.muted ? 'Unmute microphone' : 'Mute microphone'} style={{ width: 44, padding: 0 }}>
            <Icon name={v.muted ? 'pause' : 'mic'} />
          </button>
        )}
        <button type="button" onClick={stopVoice} style={{ fontWeight: 700 }}>{live ? 'End' : 'Close'}</button>
      </header>
      {v.lines.slice(-6).map((l, i) => (
        <p key={i} className={`voice-line ${l.who}`}>{l.text}</p>
      ))}
      {v.state === 'listening' && !v.lines.length && <p className="muted" style={{ margin: 0 }}>Say “log 2 idli for breakfast” or “how much water today?”</p>}
      {v.error && <p role="alert" style={{ color: '#dc2626', margin: 0 }}>{v.error}</p>}
      {v.state === 'error' && <button type="button" className="btn-primary" onClick={startVoice}>Try again</button>}
    </section>
  )
}

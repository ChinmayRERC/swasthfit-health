// Floating SwasthFit agent (Gemini Live). Lives in the app layout so a conversation keeps going while the coach opens
// other pages; tells the coach which screen is open after every route change.
// Off: a "Talk to coach" button. Once connected: just a round floating mic. Tap it to stop the coach mid-sentence,
// or to mute and unmute; the small × ends the conversation. The whole transcript is on the AI Coach page.
import { useEffect, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { useSession } from '../lib/supabase'
import { interruptCoach, noteScreen, setVoiceNavigator, startVoice, stopVoice, subscribeVoice, toggleMute, voiceSnapshot } from '../lib/voice'

const STATUS = { off: '', connecting: 'Connecting…', listening: 'Listening', speaking: 'Speaking · tap to stop', reconnecting: 'Reconnecting…', error: 'Stopped' }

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
  if (pathname === '/coach') return null // the coach page shows the whole conversation itself

  if (v.state === 'off')
    return (
      <button type="button" className="voice-fab btn-primary" onClick={startVoice} aria-label="Talk to the AI coach, hands-free">
        <Icon name="mic" /> <span>Talk to coach</span>
      </button>
    )

  if (v.state === 'error')
    return (
      <section className="voice-panel card" role="alert">
        <header style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="voice-dot error" aria-hidden />
          <b style={{ flex: 1 }}>Coach stopped</b>
          <button type="button" onClick={stopVoice}>Close</button>
        </header>
        {v.error && <p style={{ color: '#dc2626', margin: 0 }}>{v.error}</p>}
        <button type="button" className="btn-primary" onClick={startVoice}>Try again</button>
      </section>
    )

  const textOnly = v.mode !== 'voice'
  const status = v.muted && !textOnly && v.state !== 'speaking' ? 'Muted · tap to talk' : STATUS[v.state]
  const tap = () => {
    if (v.state === 'speaking') interruptCoach()
    else if (!textOnly && (v.state === 'listening' || v.muted)) toggleMute()
    else if (textOnly) void startVoice()
  }
  const label = v.state === 'speaking' ? 'Stop the coach talking' : textOnly ? 'Talk to the coach' : v.muted ? 'Unmute microphone' : 'Mute microphone'

  return (
    <div className="voice-float" aria-live="polite">
      <span className="voice-status">{status}{v.camera && ' · camera on'}</span>
      <button type="button" className={`voice-mic ${v.muted && !textOnly && v.state !== 'speaking' ? 'muted' : v.state}`} onClick={tap} aria-label={label} aria-pressed={v.muted || undefined}>
        <Icon name={v.state === 'speaking' ? 'pause' : 'mic'} size={26} />
      </button>
      <button type="button" className="voice-end" onClick={stopVoice} aria-label="End the conversation with the coach">×</button>
    </div>
  )
}

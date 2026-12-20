// AI Coach (synopsis 5.7): one Gemini Live agent for voice AND typing. Typed messages go into the same live session
// as the hands-free voice coach (lib/voice.ts), so both share one conversation and the same in-app tools.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Icon from '../components/Icon'
import SignIn from '../components/SignIn'
import { useSession } from '../lib/supabase'
import { clearLines, sendText, setSpeakReplies, startVoice, stopVoice, subscribeVoice, toggleMute, voiceSnapshot } from '../lib/voice'

const SUGGESTIONS = ['Open push-ups', 'Log 2 idli and sambar for breakfast', 'How did I do this week?', 'Start day 1 of the beginner program']
const STATE = { off: '', connecting: 'Connecting…', listening: 'Listening', speaking: 'Speaking', reconnecting: 'Reconnecting…', error: 'Stopped' }

export default function Coach() {
  const session = useSession()
  const v = useSyncExternalStore(subscribeVoice, voiceSnapshot)
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const live = v.state !== 'off' && v.state !== 'error'

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [v.lines])

  function send(text: string) {
    if (!text.trim()) return
    setInput('')
    void sendText(text)
  }

  if (!session)
    return (
      <section style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
        <header className="page-header"><div><p className="eyebrow">Ask anything</p><h1>AI Coach</h1></div></header>
        <p>Sign in to talk to the AI coach. It can run the app for you by voice or text.</p>
        <SignIn />
      </section>
    )

  return (
    <section style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
      <header className="page-header"><div><p className="eyebrow">Ask anything</p><h1>AI Coach</h1></div></header>
      <p className="muted" style={{ fontSize: 13, marginTop: -8 }}>General fitness guidance only, not medical advice. See a doctor for injuries or health conditions.</p>

      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {live ? (
          <>
            <span className={`voice-dot ${v.state}`} aria-hidden />
            <b style={{ flex: 1, minWidth: 140 }}>{v.mode === 'voice' ? (v.muted ? 'Muted' : STATE[v.state]) : `Chat · ${STATE[v.state]}`}{v.camera && ' · camera shared'}</b>
            {v.mode === 'voice' ? (
              <button type="button" onClick={toggleMute} aria-pressed={v.muted}>{v.muted ? 'Unmute' : 'Mute'}</button>
            ) : (
              <button type="button" className="btn-primary" onClick={startVoice}><Icon name="mic" /> Talk</button>
            )}
            <button type="button" onClick={stopVoice} style={{ fontWeight: 700 }}>End</button>
          </>
        ) : (
          <>
            <p style={{ margin: 0, flex: 1, minWidth: 200 }}><b>Talk hands-free, or type.</b> One coach that runs the app for you: “open push-ups”, “log 2 idli”, “watch my squats”, “how did I sleep this week?”</p>
            <button type="button" className="btn-primary" onClick={startVoice}><Icon name="mic" /> Start talking</button>
          </>
        )}
      </div>

      <div aria-live="polite" style={{ display: 'grid', gap: 8, margin: '12px 0' }}>
        {v.lines.map((l, i) =>
          l.who === 'action' ? (
            <small key={i} className="muted" style={{ paddingLeft: 6 }}>{l.text}</small>
          ) : (
            <p key={i} style={{ margin: 0, padding: '12px 14px', borderRadius: 18, whiteSpace: 'pre-wrap', maxWidth: '85%', justifySelf: l.who === 'you' ? 'end' : 'start',
              background: l.who === 'you' ? 'var(--green)' : '#fff', border: l.who === 'you' ? 0 : '1px solid var(--line)', color: l.who === 'you' ? '#fff' : 'inherit' }}>
              {l.text.trim()}
            </p>
          ),
        )}
        {v.state === 'connecting' && <p className="muted" style={{ margin: 0 }}>Connecting to the coach…</p>}
        <div ref={endRef} />
      </div>

      {!v.lines.length && !live && (
        <p style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SUGGESTIONS.map((s) => <button type="button" key={s} style={{ borderRadius: 22, fontWeight: 600 }} onClick={() => send(s)}>{s}</button>)}
        </p>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(input) }} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderRadius: 28, background: '#fff', border: '1px solid var(--line)' }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask, or tell the coach what to do" aria-label="Message" style={{ flex: 1, minWidth: 0, border: 0, borderRadius: 22, background: 'var(--ground)' }} />
        <button type="button" onClick={startVoice} aria-label="Talk to the coach hands-free" title="Talk hands-free" style={{ width: 48, padding: 0, borderRadius: 24 }}><Icon name="mic" /></button>
        <button disabled={!input.trim()} aria-label="Send" style={{ width: 48, minHeight: 48, padding: 0, borderRadius: 24 }}><Icon name="send" /></button>
      </form>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
        {v.mode === 'text' && (
          <label><input type="checkbox" checked={v.speakReplies} onChange={(e) => setSpeakReplies(e.target.checked)} /> Speak replies</label>
        )}
        {v.lines.length > 0 && <button type="button" onClick={() => { stopVoice(); clearLines() }}>New chat</button>}
      </div>
      {v.error && <p role="alert" style={{ color: '#dc2626' }}>{v.error}</p>}
    </section>
  )
}

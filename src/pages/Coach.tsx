// AI Coach chat (synopsis 5.7): context-aware answers from LLaMA 3.1 70B, streamed, with voice input and output.
import Icon from '../components/Icon'
import { useRef, useState } from 'react'
import SignIn from '../components/SignIn'
import { askCoach, type ChatMessage } from '../lib/ai'
import { get, getLog } from '../lib/store'
import { useSession } from '../lib/supabase'

const SUGGESTIONS = ['What should I eat after a workout?', 'How do I fix knee pain during squats?', 'Make me a 20-minute home workout']

// Browser speech APIs (Chrome, Edge, Safari). Typed loosely because TypeScript's DOM types lack SpeechRecognition.
type Recognition = { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start(): void }
const SpeechRecognition = (window as unknown as Record<string, new () => Recognition>).SpeechRecognition ??
  (window as unknown as Record<string, new () => Recognition>).webkitSpeechRecognition

/** What the coach knows about the user: profile, today, last week of meals, recent workouts. */
function userContext() {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
  return {
    profile: get('profile'),
    today: getLog(),
    recentMeals: get('meals').filter((m) => m.date >= weekAgo).map(({ date, name, calories, proteinG }) => ({ date, name, calories, proteinG })),
    recentWorkouts: get('sessions').slice(-5).map(({ date, sets, durationSec }) => ({ date, durationSec, sets })),
  }
}

export default function Coach() {
  const session = useSession()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [speak, setSpeak] = useState(false)
  const [listening, setListening] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  async function send(text: string) {
    if (!text.trim() || busy) return
    const history: ChatMessage[] = [...messages, { role: 'user', content: text.trim() }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setInput('')
    setError('')
    setBusy(true)
    try {
      const answer = await askCoach(history, userContext(), (soFar) => {
        setMessages([...history, { role: 'assistant', content: soFar }])
        endRef.current?.scrollIntoView({ block: 'end' })
      })
      if (speak && answer) {
        const u = new SpeechSynthesisUtterance(answer)
        u.lang = 'en-IN'
        speechSynthesis.speak(u)
      }
    } catch (e) {
      setMessages(history)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function listen() {
    const r = new SpeechRecognition()
    r.lang = 'en-IN'
    r.onresult = (e) => send(e.results[0][0].transcript)
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }

  if (!session)
    return (
      <section style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
        <header className="page-header"><div><p className="eyebrow">Ask anything</p><h1>AI Coach</h1></div></header>
        <p>Sign in to chat with the AI coach.</p>
        <SignIn />
      </section>
    )

  return (
    <section style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
      <header className="page-header"><div><p className="eyebrow">Ask anything</p><h1>AI Coach</h1></div></header>
      <p className="muted" style={{ fontSize: 13, marginTop: -8 }}>General fitness guidance only, not medical advice. See a doctor for injuries or health conditions.</p>

      <div aria-live="polite" style={{ display: 'grid', gap: 8, margin: '12px 0' }}>
        {messages.map((m, i) => (
          <p key={i} style={{ margin: 0, padding: '12px 14px', borderRadius: 18, whiteSpace: 'pre-wrap', justifySelf: m.role === 'user' ? 'end' : 'start',
            background: m.role === 'user' ? 'var(--green)' : '#fff', border: m.role === 'user' ? 0 : '1px solid var(--line)', color: m.role === 'user' ? '#fff' : 'inherit', maxWidth: '85%' }}>
            {m.content || '…'}
          </p>
        ))}
        <div ref={endRef} />
      </div>

      {!messages.length && (
        <p style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SUGGESTIONS.map((s) => <button type="button" key={s} style={{ borderRadius: 22, fontWeight: 600 }} onClick={() => send(s)}>{s}</button>)}
        </p>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(input) }} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderRadius: 28, background: '#fff', border: '1px solid var(--line)' }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about food, workouts or sleep" aria-label="Message" style={{ flex: 1, minWidth: 0, border: 0, borderRadius: 22, background: 'var(--ground)' }} />
        {SpeechRecognition && (
          <button type="button" onClick={listen} disabled={busy || listening} aria-label="Speak your question" style={{ width: 48, padding: 0, borderRadius: 24 }}>{listening ? '…' : <Icon name="mic" />}</button>
        )}
        <button disabled={busy || !input.trim()} aria-label="Send" style={{ width: 48, minHeight: 48, padding: 0, borderRadius: 24 }}><Icon name="send" /></button>
      </form>
      <label style={{ display: 'block', marginTop: 8 }}>
        <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> Read answers aloud
      </label>
      {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
    </section>
  )
}

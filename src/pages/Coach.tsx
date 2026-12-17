// AI Coach chat (synopsis 5.7): context-aware answers from Google Gemini, streamed. It can act in the app with the
// same tools as the hands-free voice coach (VoiceCoach), and the 🎤 button starts that voice coach.
import { useRef, useState, useSyncExternalStore } from 'react'
import Icon from '../components/Icon'
import SignIn from '../components/SignIn'
import { askCoach, coachContext, type ChatMessage } from '../lib/ai'
import { lookupForQuestion } from '../lib/retrieve'
import { useSession } from '../lib/supabase'
import { runTool, startVoice, TOOLS } from '../lib/voice'

const SUGGESTIONS = ['Open push-ups', 'Log 2 idli and sambar for breakfast', 'How am I doing today?', 'Start day 1 of the beginner program']

// The chat lives outside the page, so it survives when the coach takes the user to another page.
let chat: ChatMessage[] = []
const listeners = new Set<() => void>()
const setChat = (next: ChatMessage[]) => { chat = next; listeners.forEach((l) => l()) }
const useChat = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => chat)

const CHAT_TOOLS = TOOLS.filter((t) => t.name !== 'end_conversation')

/** Short label for what the coach just did, shown under its reply. */
function actionLabel(name: string, args: Record<string, unknown> | undefined, result: Record<string, unknown>) {
  const a = args ?? {}
  const what: Record<string, string> = {
    log_meal: `Logged ${a.name ?? 'a meal'}`,
    update_daily_log: 'Updated today’s log',
    get_today_summary: 'Checked today’s summary',
    open_page: `Opened ${String(a.page ?? 'page').replace(/_/g, ' ')}`,
    start_form_check: `Started form check: ${a.exercise ?? ''}`,
    read_screen: 'Read the screen',
    tap: `Tapped “${a.target ?? a.name ?? ''}”`,
    type_text: 'Typed into a field',
    scroll: 'Scrolled',
    go_back: 'Went back',
    find_in_library: `Searched the library for “${a.query ?? ''}”`,
    open_exercise: 'Opened the exercise',
    start_workout: 'Started the workout',
  }
  return `${result.ok === false ? '✗' : '✓'} ${what[name] ?? name}${result.ok === false && result.error ? ` (${result.error})` : ''}`
}

export default function Coach() {
  const session = useSession()
  const messages = useChat()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [speak, setSpeak] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  async function send(text: string) {
    if (!text.trim() || busy) return
    const history: ChatMessage[] = [...chat, { role: 'user', content: text.trim() }]
    let reply: ChatMessage = { role: 'assistant', content: '', actions: [] }
    const show = () => {
      setChat([...history, reply])
      endRef.current?.scrollIntoView({ block: 'end' })
    }
    show()
    setInput('')
    setError('')
    setBusy(true)
    try {
      const answer = await askCoach(
        history.map(({ role, content }) => ({ role, content })),
        { ...coachContext(), currentPage: location.pathname, fromAppLibrary: lookupForQuestion(text) },
        (soFar) => { reply = { ...reply, content: soFar }; show() },
        {
          tools: CHAT_TOOLS,
          run: (call) => runTool(call),
          onAction: (call, result) => {
            reply = { ...reply, actions: [...(reply.actions ?? []), actionLabel(call.name, call.args, result)] }
            show()
          },
        },
      )
      if (speak && answer) {
        const u = new SpeechSynthesisUtterance(answer)
        u.lang = 'en-IN'
        speechSynthesis.speak(u)
      }
    } catch (e) {
      setChat(history.slice(0, -1))
      setInput(text)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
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
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <p style={{ margin: 0, flex: 1, minWidth: 200 }}><b>Talk hands-free.</b> The coach answers out loud and runs the app for you: “open push-ups”, “log 2 idli”, “start day 2 of the beginner program”, “tap Save”. Typing here works the same way.</p>
        <button type="button" className="btn-primary" onClick={startVoice}><Icon name="mic" /> Start talking</button>
      </div>

      <div aria-live="polite" style={{ display: 'grid', gap: 8, margin: '12px 0' }}>
        {messages.map((m, i) => (
          <div key={i} style={{ justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '85%', display: 'grid', gap: 4 }}>
            {(m.content || !m.actions?.length) && (
              <p style={{ margin: 0, padding: '12px 14px', borderRadius: 18, whiteSpace: 'pre-wrap',
                background: m.role === 'user' ? 'var(--green)' : '#fff', border: m.role === 'user' ? 0 : '1px solid var(--line)', color: m.role === 'user' ? '#fff' : 'inherit' }}>
                {m.content.trim() || '…'}
              </p>
            )}
            {m.actions?.map((a, j) => <small key={j} className="muted" style={{ paddingLeft: 6 }}>{a}</small>)}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {!messages.length && (
        <p style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SUGGESTIONS.map((s) => <button type="button" key={s} style={{ borderRadius: 22, fontWeight: 600 }} onClick={() => send(s)}>{s}</button>)}
        </p>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(input) }} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderRadius: 28, background: '#fff', border: '1px solid var(--line)' }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask, or tell the coach what to do" aria-label="Message" style={{ flex: 1, minWidth: 0, border: 0, borderRadius: 22, background: 'var(--ground)' }} />
        <button type="button" onClick={startVoice} aria-label="Talk to the coach hands-free" title="Talk hands-free" style={{ width: 48, padding: 0, borderRadius: 24 }}><Icon name="mic" /></button>
        <button disabled={busy || !input.trim()} aria-label="Send" style={{ width: 48, minHeight: 48, padding: 0, borderRadius: 24 }}><Icon name="send" /></button>
      </form>
      <label style={{ display: 'block', marginTop: 8 }}>
        <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> Read answers aloud
      </label>
      {messages.length > 0 && <button type="button" onClick={() => setChat([])} disabled={busy} style={{ marginTop: 8 }}>New chat</button>}
      {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
    </section>
  )
}

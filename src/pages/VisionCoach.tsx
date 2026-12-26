// Camera coach (synopsis 5.4–5.5) for every exercise and yoga pose: pick by picture, press one button,
// and it counts reps or times holds, runs the sets and rests, gives cues and saves the session. All on-device.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Exercise, Muscle, Session } from '../types'
import CoachView from '../components/CoachView'
import ExerciseGif from '../components/ExerciseGif'
import ExercisePicker, { Tile } from '../components/ExercisePicker'
import Icon from '../components/Icon'
import MuscleMap, { muscleLabel } from '../components/MuscleMap'
import { checkForm } from '../lib/ai'
import { setFormControls } from '../lib/agentTools'
import { findRule } from '../lib/exercises'
import { useFullscreen } from '../lib/fullscreen'
import { findExercise, itemFor } from '../lib/library'
import { get, newId, today, upsert, useStore } from '../lib/store'
import { useSession } from '../lib/supabase'
import { say, setupTip, useCameraCoach, type SetResult } from '../lib/useCameraCoach'
import { useRemote } from '../lib/useRemote'
import { attachCamera, detachCamera, noteToCoach, startVoice, subscribeVoice, voiceActive, voiceSnapshot } from '../lib/voice'
import { kcal, todayWeekday } from '../lib/workout'
import { muted, row } from '../components/ui'

const AI_CUE_SHOW_MS = 5000

export default function VisionCoach({ exerciseId: initial }: { exerciseId?: string }) {
  const [params] = useSearchParams()
  const [id, setId] = useState(() => initial ?? params.get('exercise') ?? '')
  const [picking, setPicking] = useState(false)
  // Muscles the user tapped on the map: they pick the exercises and tell the AI coach what to focus on.
  const [focus, setFocus] = useState<Muscle[]>(() => (params.get('focus')?.split(',').filter(Boolean) ?? []) as Muscle[])
  useEffect(() => { const p = params.get('exercise'); if (p) setId(p) }, [params]) // the voice coach links here
  useRemote(id ? [id] : [])
  const coach = useCameraCoach(id, {
    // The live voice coach hears every rep: as context, and a spoken nudge every 3rd rep or on a half rep.
    onEvent: (ev, l, cue) => {
      if (!voiceActive()) return
      noteToCoach(ev === 'rep' ? `reps: ${l.reps}${cue ? ` (form issue: ${cue})` : ' (clean)'}` : `half rep, not full range (reps still ${l.reps})`, ev === 'partial' || l.reps % 3 === 0)
    },
  })

  if (!id || picking)
    return (
      <section style={{ maxWidth: 1000, margin: '0 auto', padding: '24px 16px' }}>
        <Picker focus={focus} setFocus={setFocus} onPick={(e) => { setId(e.id); setPicking(false) }} onCancel={id ? () => setPicking(false) : undefined} />
      </section>
    )
  return <Session key={id} id={id} focus={focus} coach={coach} onChange={() => { coach.stop(); setPicking(true) }} autostart={!!params.get('autostart')} />
}

/** Step 1: choose by picture. Today's plan and recent exercises come first, so most people just tap. */
function Picker({ onPick, onCancel, focus, setFocus }: { onPick: (e: Exercise) => void; onCancel?: () => void; focus: Muscle[]; setFocus: (m: Muscle[]) => void }) {
  const workouts = useStore('workouts')
  const sessions = useStore('sessions')
  const planned = workouts.filter((w) => w.days?.includes(todayWeekday()) && w.items.length)
  const recent = useMemo(() => [...new Set(sessions.slice().reverse().flatMap((s) => s.sets.map((x) => x.exerciseId)))].slice(0, 6), [sessions])
  const todayIds = [...new Set(planned.flatMap((w) => w.items.map((i) => i.exerciseId)))].slice(0, 8)
  useRemote([...recent, ...todayIds])
  const tiles = (ids: string[]) => (
    <div className="exercise-grid pick-grid">{ids.map((x) => findExercise(x)).filter((e): e is Exercise => !!e).map((e) => <Tile key={e.id} e={e} onClick={() => onPick(e)} />)}</div>
  )

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Camera coach</p><h1>What are you doing today?</h1>
          <p>Tap a picture. I'll count your reps, time your holds and tell you how to fix your form, for any of the 1,600+ exercises and yoga poses.</p></div>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </header>
      {planned.length > 0 && (
        <>
          <div className="section-title"><h3>From today's plan</h3>
            {planned.map((w) => <Link key={w.id} className="btn-primary" to={`/routines?start=workout:${w.id}&camera=1`}><Icon name="camera" size={16} /> Coach me through "{w.name}"</Link>)}
          </div>
          {tiles(todayIds)}
        </>
      )}
      {recent.length > 0 && <><div className="section-title"><h3>Do again</h3></div>{tiles(recent)}</>}
      <div className="section-title"><h3>Or tap the muscles you want to work</h3></div>
      <p style={{ ...muted, marginTop: -6 }}>Pick one or more. The list below shows exercises for them, and the AI coach will focus on them.</p>
      <div className="coach-muscle-map"><MuscleMap multi selected={focus} onPick={setFocus} /></div>
      <div className="section-title">
        <h3>{focus.length ? `For your ${focus.map((m) => muscleLabel(m).toLowerCase()).join(', ')}` : planned.length || recent.length ? 'Or pick anything' : 'Good ones to start with'}</h3>
        {focus.length > 0 && <button type="button" className="btn-link" onClick={() => setFocus([])}>Show all</button>}
      </div>
      <ExercisePicker onPick={onPick} muscles={focus} />
    </>
  )
}

/** Step 2: one button starts the camera; sets, rests and saving happen by themselves. */
function Session({ id, coach, onChange, autostart, focus }: { id: string; coach: ReturnType<typeof useCameraCoach>; onChange: () => void; autostart: boolean; focus: Muscle[] }) {
  const e = findExercise(id)!
  const focusText = focus.map(muscleLabel).join(', ')
  const rx = itemFor(e)
  const perSide = !!e.rx.perSide
  const goal = { reps: rx.reps, holdSec: rx.holdSec && rx.holdSec * (perSide ? 2 : 1) }
  const weightKg = useStore('profile')?.weightKg ?? 65
  const signedIn = !!useSession()
  const voice = useSyncExternalStore(subscribeVoice, voiceSnapshot)
  const voiceOn = voice.state !== 'off' && voice.state !== 'error'
  const [sets, setSets] = useState<SetResult[]>([])
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work')
  const [restEnd, setRestEnd] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [saved, setSaved] = useState('')
  const [aiCue, setAiCue] = useState({ text: '', until: 0 })
  const [aiBusy, setAiBusy] = useState(false)
  const startedAt = useRef(new Date())
  const { live, status } = coach
  const running = status === 'running'
  const rule = findRule(id)
  // The camera screen opens in full screen; the corner button switches back and forth. It ends with the session.
  const fs = useFullscreen(true)
  useEffect(() => { if (phase === 'done') fs.exit() }, [phase])
  const startCamera = () => { fs.retry(); void coach.start() }

  // Reach the goal: the set ends by itself, then a rest, then the next set.
  const reached = phase === 'work' && running && ((goal.reps && live.reps >= goal.reps) || (goal.holdSec && live.holdSec >= goal.holdSec))
  useEffect(() => { if (reached) finishSet() })
  useEffect(() => {
    if (phase !== 'rest') return
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= restEnd) nextSet()
    }, 250)
    return () => clearInterval(t)
  })
  // Holds done on both sides: say when to switch.
  const switched = useRef(false)
  useEffect(() => {
    if (perSide && goal.holdSec && live.holdSec >= goal.holdSec / 2 && !switched.current && phase === 'work') { switched.current = true; say('Switch sides', true) }
  }, [live.holdSec])

  function finishSet() {
    const r = coach.result()
    if (!r || (!r.reps && !r.holdSec)) return
    const all = [...sets, r]
    setSets(all)
    switched.current = false
    if (all.length >= rx.sets) return save(all)
    say(`Set ${all.length} done. Rest.`, true)
    coach.setPaused(true)
    setRestEnd(Date.now() + rx.restSec * 1000)
    setNow(Date.now())
    setPhase('rest')
    if (voiceActive()) noteToCoach(`Set ${all.length} of ${rx.sets} done: ${r.holdSec ? `${r.holdSec} s held` : `${r.reps} reps`}. Resting ${rx.restSec} s.`, true)
  }
  function nextSet() {
    coach.resetCount()
    coach.setPaused(false)
    setPhase('work')
    say('Go', true)
  }

  function save(all: SetResult[]) {
    coach.stop()
    setPhase('done')
    if (!all.length) return setSaved('Nothing was counted, so nothing was saved.')
    const durationSec = Math.round((Date.now() - startedAt.current.getTime()) / 1000)
    const session: Session = {
      id: newId(), date: today(), startedAt: startedAt.current.toISOString(), durationSec, source: 'vision-coach',
      sets: all.map(({ exerciseId, reps, holdSec, formScore, cues }) => ({ exerciseId, reps, holdSec, formScore, cues })),
      caloriesBurned: Math.round(kcal(e.met, weightKg, durationSec) * 10) / 10,
    }
    upsert('sessions', session)
    const scores = all.map((s) => s.formScore).filter((x): x is number => x !== undefined)
    const total = all.reduce((t, s) => t + (s.holdSec ?? s.reps), 0)
    const msg = `${all.length} ${all.length === 1 ? 'set' : 'sets'}, ${total} ${e && all[0].holdSec !== undefined ? 'seconds held' : 'reps'}${scores.length ? `, form ${Math.round(scores.reduce((a, b) => a + b) / scores.length)}%` : ''}, ≈ ${Math.round(session.caloriesBurned)} kcal.`
    setSaved(msg)
    say('Well done! Saved.', true)
    if (voiceActive()) noteToCoach(`Camera session ended. ${e.name}: ${msg} Cues seen: ${[...new Set(all.flatMap((s) => s.cues))].join('; ') || 'none'}. Sum it up in one or two sentences.`, true)
  }
  function endNow() {
    const r = coach.result()
    save(r && (r.reps || r.holdSec) && phase === 'work' ? [...sets, r] : sets)
  }

  // Live voice coach: it sees 1 frame a second while the camera runs, and hears every rep.
  useEffect(() => {
    if (!running || !voiceOn || !coach.videoRef.current) return
    attachCamera(coach.videoRef.current)
    noteToCoach(`Camera coach started: ${e.name}. Goal ${rx.sets} sets of ${rx.reps ? `${rx.reps} reps` : `${rx.holdSec} s`}.${focusText ? ` The user wants to work: ${focusText}; tune your tips to those muscles.` : ''} You can now see the user. Give one short tip to get set up.`, true)
    return () => detachCamera()
  }, [running, voiceOn, id])
  const endRef = useRef(endNow)
  endRef.current = endNow
  useEffect(() => {
    if (!running) return
    setFormControls({
      status: () => ({ exercise: e.name, set: sets.length + 1, of: rx.sets, reps: live.reps, halfReps: live.partials, heldSec: live.holdSec, lastCue: live.cue || undefined }),
      stop: () => endRef.current(),
    })
    return () => setFormControls(null)
  }, [running, sets.length, live])

  // The voice coach can open this page and start the camera hands-free.
  const auto = useRef(autostart)
  useEffect(() => { if (auto.current) { auto.current = false; void coach.start() } }, [])

  async function askAi() {
    const video = coach.videoRef.current
    if (!video || !running) return
    const frame = document.createElement('canvas')
    frame.width = 480
    frame.height = Math.round((480 * video.videoHeight) / video.videoWidth)
    frame.getContext('2d')!.drawImage(video, 0, 0, frame.width, frame.height)
    setAiBusy(true)
    try { setAiCue({ text: await checkForm(frame.toDataURL('image/jpeg', 0.7), focusText ? `${e.name}, focus ${focusText}`.slice(0, 60) : e.name), until: Date.now() + AI_CUE_SHOW_MS }) }
    catch (err) { coach.setError(err instanceof Error ? err.message : String(err)) }
    finally { setAiBusy(false) }
  }

  function again() { setSets([]); setSaved(''); setPhase('work'); startedAt.current = new Date(); fs.enter(); void coach.start() }

  const amount = rx.reps ? `${rx.reps} reps` : `${rx.holdSec} s${perSide ? ' each side' : ''}`
  const restLeft = Math.max(0, Math.ceil((restEnd - now) / 1000))
  const banner = phase === 'rest' ? `Rest ${restLeft} s\nNext: set ${sets.length + 1} of ${rx.sets}` : undefined
  const aiTip = aiCue.text && Date.now() < aiCue.until ? <p className="tip" role="status"><b>AI coach:</b> {aiCue.text}</p> : null
  const actions = phase === 'done' ? null : running ? (
    <div className="big-actions">
      {phase === 'rest'
        ? <button type="button" className="btn-primary" onClick={nextSet}>Skip rest</button>
        : <button type="button" className="btn-primary" onClick={finishSet} disabled={!live.reps && !live.holdSec}>Set done</button>}
      <button type="button" className="btn-soft" onClick={endNow}>End and save</button>
      {!voiceOn && signedIn && <button type="button" className="btn-soft" onClick={() => void startVoice()}><Icon name="mic" size={18} />Talk to the coach</button>}
      {signedIn && <button type="button" className="btn-soft" onClick={askAi} disabled={aiBusy}>{aiBusy ? 'Checking…' : <><Icon name="spark" size={18} />Ask AI about my form</>}</button>}
    </div>
  ) : (
    <div className="big-actions">
      <button type="button" className="btn-primary" onClick={startCamera} disabled={status === 'loading'}><Icon name="camera" size={18} />Start camera</button>
      {signedIn && !voiceOn && (
        <button type="button" className="btn-soft" onClick={() => { void startVoice(); startCamera() }} disabled={status === 'loading'}><Icon name="mic" size={18} />Start with voice coach</button>
      )}
    </div>
  )

  return (
    <section className="coach-session">
      <header className="page-header">
        <div><p className="eyebrow">Camera coach</p><h1>{e.name}</h1>{focusText && <p style={{ ...muted, margin: '4px 0 0' }}>Focus: {focusText}</p>}</div>
        <button type="button" onClick={onChange} disabled={phase === 'rest'}>Change exercise</button>
      </header>

      <div className="coach-layout">
        <div>
          <CoachView coach={coach} goal={goal} banner={banner} setupTip={setupTip(id)} full={fs.on} onFullscreen={fs.toggle}>
            <p className="coach-now"><b>{e.name}</b> Set {Math.min(sets.length + 1, rx.sets)} of {rx.sets}, {amount}</p>
            {aiTip}
            {actions}
          </CoachView>
          {!fs.on && aiTip}

          {phase === 'done' ? (
            <div className="card" style={{ marginTop: 12 }}>
              <h3 style={{ marginTop: 0 }}>{saved.startsWith('Nothing') ? 'Session ended' : 'Saved ✓'}</h3>
              <p>{saved}</p>
              <div className="big-actions">
                <button type="button" className="btn-primary" onClick={again}><Icon name="camera" size={18} />Do it again</button>
                <button type="button" className="btn-soft" onClick={onChange}>Pick another exercise</button>
                <AddToRoutine exercise={e} />
              </div>
            </div>
          ) : !fs.on && actions}
          {!fs.on && coach.error && <p role="alert" style={{ color: '#dc2626' }}>{coach.error}</p>}
          <p style={{ ...muted, fontSize: 13 }}>
            {rule ? 'This exercise has a full form check.' : e.kind === 'yoga' ? 'Pose match compares you with the animation.' : 'The coach finds the joint you move and counts each rep.'}
            {' '}The video never leaves your device{signedIn ? ' unless you use the AI or voice coach' : ''}.
          </p>
        </div>

        <aside className="coach-ref card">
          <ExerciseGif url={e.gifUrl} name={e.name} icon={e.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
          <p style={{ margin: '12px 0 4px', fontWeight: 800, fontSize: 18 }}>
            {phase === 'done' ? 'Finished' : `Set ${Math.min(sets.length + 1, rx.sets)} of ${rx.sets}`} · {amount}
          </p>
          <div style={{ ...row, gap: 6, marginBottom: 8 }}>
            {Array.from({ length: rx.sets }, (_, i) => (
              <span key={i} style={{ width: 28, height: 8, borderRadius: 99, background: i < sets.length ? 'var(--green)' : 'var(--line)' }} />
            ))}
          </div>
          {e.steps.length > 0 && <ol style={{ paddingLeft: 18, margin: 0, fontSize: 14 }}>{e.steps.slice(0, 3).map((s, i) => <li key={i}>{s}</li>)}</ol>}
          {e.safety[0] && <p style={{ ...muted, fontSize: 13 }}>⚠ {e.safety[0]}</p>}
        </aside>
      </div>
    </section>
  )
}

/** After a session: keep this exercise in a routine. */
function AddToRoutine({ exercise }: { exercise: Exercise }) {
  const workouts = useStore('workouts')
  const [target, setTarget] = useState('new')
  const [done, setDone] = useState('')
  if (done) return <span role="status" style={{ alignSelf: 'center' }}>{done}</span>
  return (
    <span style={{ ...row, flexWrap: 'nowrap' }}>
      <select value={target} onChange={(ev) => setTarget(ev.target.value)} aria-label="Routine" style={{ minWidth: 0 }}>
        <option value="new">New routine</option>
        {workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      <button type="button" onClick={() => {
        const item = itemFor(exercise)
        if (target === 'new') { upsert('workouts', { id: newId(), name: `My routine ${get('workouts').length + 1}`, items: [item], days: [] }); setDone('Added to a new routine.') }
        else { const w = get('workouts').find((x) => x.id === target)!; upsert('workouts', { ...w, items: [...w.items, item] }); setDone(`Added to "${w.name}".`) }
      }}>+ Add to routine</button>
    </span>
  )
}

// Hands-free voice coach: speech-to-speech with Google Gemini Live, plus tools that let the coach drive the whole app
// (log meals, water, sleep, steps and weight; read today's summary; open pages, exercises and workouts; and see, tap,
// type and scroll on any screen via screen.ts).
// Audio goes straight from the browser to Google using a short-lived token from the live-token Edge Function.
import { APP_CONTEXT } from './appContext'
import type { FunctionCall, FunctionDeclaration, LiveServerMessage, Session } from '@google/genai'
import { coachContext, liveToken } from './ai'
import { EXERCISES } from './exercises'
import { LIBRARY, PROGRAMS } from './library'
import { readScreen, scroll, tap, typeInto } from './screen'
import { get, getLog, newId, today, updateLog, upsert } from './store'
import type { MealType } from '../types'

export type VoiceState = 'off' | 'connecting' | 'listening' | 'speaking' | 'error'
export interface Line { who: 'you' | 'coach'; text: string }
export interface Snapshot { state: VoiceState; muted: boolean; lines: Line[]; error: string }

const PAGES: Record<string, string> = {
  today: '/', food: '/food', meal_history: '/meals', workouts: '/workouts', yoga: '/yoga', routines: '/routines',
  vision_coach: '/vision-coach', coach_chat: '/coach', progress: '/progress', profile: '/profile',
  privacy_policy: '/privacy', medical_disclaimer: '/disclaimer',
}

// ---------- state shared with the UI ----------

let snap: Snapshot = { state: 'off', muted: false, lines: [], error: '' }
const listeners = new Set<() => void>()
function update(patch: Partial<Snapshot>) {
  snap = { ...snap, ...patch }
  listeners.forEach((l) => l())
}
export const voiceSnapshot = () => snap
export function subscribeVoice(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** The layout registers React Router's navigate here so the coach can open pages. */
let go: (path: string) => void = (path) => { location.assign(path) }
export const setVoiceNavigator = (fn: (path: string) => void) => { go = fn }

function addLine(who: Line['who'], text: string) {
  if (!text) return
  const lines = snap.lines.slice()
  const last = lines.at(-1)
  if (last?.who === who) lines[lines.length - 1] = { who, text: last.text + text } // transcripts arrive in pieces
  else lines.push({ who, text })
  update({ lines: lines.slice(-6) })
}

// ---------- tools ----------

const S = 'STRING', N = 'NUMBER'
const TOOLS: FunctionDeclaration[] = [
  {
    name: 'log_meal',
    description: 'Log food the user says they ate. Estimate portion and nutrition for Indian or global food yourself. Say what you logged.',
    parameters: {
      type: 'OBJECT', required: ['name', 'servingSize', 'calories', 'proteinG', 'carbsG', 'fatG'],
      properties: {
        name: { type: S, description: 'Dish name, e.g. "Masala dosa"' },
        servingSize: { type: S, description: 'e.g. "2 idli" or "1 bowl (250 g)"' },
        mealType: { type: S, enum: ['breakfast', 'lunch', 'dinner', 'snack'], description: 'Guess from the time of day if not said' },
        calories: { type: N }, proteinG: { type: N }, carbsG: { type: N }, fatG: { type: N }, fiberG: { type: N },
      },
    },
  },
  {
    name: 'update_daily_log',
    description: "Update today's log. Only include what the user told you.",
    parameters: {
      type: 'OBJECT',
      properties: {
        addWaterMl: { type: N, description: 'Water to ADD to today, in ml (1 glass ≈ 250 ml)' },
        sleepHours: { type: N, description: "Last night's sleep in hours" },
        steps: { type: N, description: 'Total steps today' },
        weightKg: { type: N, description: 'Body weight today in kg' },
      },
    },
  },
  {
    name: 'get_today_summary',
    description: "Get today's meals, calories, macros, water, sleep and steps against the user's targets.",
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'open_page',
    description: 'Open a screen in the app when the user asks to see or go somewhere.',
    parameters: { type: 'OBJECT', required: ['page'], properties: { page: { type: S, enum: Object.keys(PAGES) } } },
  },
  {
    name: 'start_form_check',
    description: 'Open the camera form checker for an exercise or yoga pose and start the camera. Tell the user to stand side-on, 2–3 m away.',
    parameters: { type: 'OBJECT', required: ['exercise'], properties: { exercise: { type: S, enum: EXERCISES.map((e) => e.id) } } },
  },
  {
    name: 'read_screen',
    description: 'See what is on the screen now: page, headings, text, alerts and every button, link, tab, text box and dropdown, numbered. Call it before tapping when unsure, and after opening a page if the user asks what is there.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'tap',
    description: 'Tap a button, link, tab, checkbox or expander on the screen, by its number from read_screen or by its name. Taps that delete or sign out need the user to say yes first; then pass confirmed: true.',
    parameters: {
      type: 'OBJECT',
      properties: { index: { type: N }, name: { type: S, description: 'Visible name, e.g. "Start camera" or "Save"' }, confirmed: { type: 'BOOLEAN' } },
    },
  },
  {
    name: 'type_text',
    description: 'Type into a text box, or choose an option in a dropdown, by its number from read_screen or its name. Replaces what is there.',
    parameters: {
      type: 'OBJECT', required: ['text'],
      properties: { index: { type: N }, name: { type: S, description: 'Field name, e.g. "Search" or "Weight (kg)"' }, text: { type: S } },
    },
  },
  {
    name: 'scroll',
    description: 'Scroll the screen.',
    parameters: { type: 'OBJECT', required: ['direction'], properties: { direction: { type: S, enum: ['down', 'up', 'top', 'bottom'] } } },
  },
  {
    name: 'go_back',
    description: 'Go back to the previous screen.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'find_in_library',
    description: "Search exercises, yoga poses, ready-made programs and the user's saved routines by name, muscle, equipment or goal. Returns ids for open_exercise and start_workout.",
    parameters: {
      type: 'OBJECT', required: ['query'],
      properties: { query: { type: S, description: 'e.g. "push up", "abs", "dumbbell", "surya namaskar", "beginner program"' } },
    },
  },
  {
    name: 'open_exercise',
    description: 'Open the detail page (steps, tips, safety) of an exercise or yoga pose. Get the id from find_in_library.',
    parameters: { type: 'OBJECT', required: ['id'], properties: { id: { type: S } } },
  },
  {
    name: 'start_workout',
    description: "Start the guided timer player for one exercise, a day of a ready-made program, or one of the user's saved routines. Get ids from find_in_library.",
    parameters: {
      type: 'OBJECT', required: ['type', 'id'],
      properties: {
        type: { type: S, enum: ['exercise', 'program', 'my_routine'] },
        id: { type: S },
        day: { type: N, description: 'Program day number, starting at 1 (default 1)' },
      },
    },
  },
  {
    name: 'end_conversation',
    description: 'End the voice session when the user says goodbye or asks you to stop listening.',
    parameters: { type: 'OBJECT', properties: {} },
  },
].map((t) => ({ ...t, behavior: 'BLOCKING' })) as unknown as FunctionDeclaration[]

const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
const num = (v: unknown) => (v == null || v === '' ? undefined : Number(v))
const str = (v: unknown) => (v == null ? undefined : String(v))

function findInLibrary(query: string) {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const q = norm(query)
  const all = q.split(' ').filter(Boolean)
  const words = all.filter((w) => w.length > 2).map((w) => w.replace(/s$/, '')) // "up", "a" match too much
  if (!words.length) words.push(...all)
  // Whole phrase in the text scores highest, then how many words appear.
  const hits = (text: string) => {
    const t = norm(text)
    const found = words.filter((w) => t.includes(w)).length
    return found < words.length && words.length > 1 && found <= words.length / 2 ? 0 : found + (t.includes(q) ? 10 : 0)
  }
  const rank = <T,>(list: T[], text: (x: T) => string) =>
    list.map((x) => ({ x, score: hits(text(x)) })).filter((r) => r.score).sort((a, b) => b.score - a.score).map((r) => r.x)
  return {
    exercises: rank(LIBRARY, (e) => [e.name, e.id, e.category, e.kind, e.difficulty, ...e.primary, ...e.equipment].join(' '))
      .slice(0, 8).map((e) => ({ id: e.id, name: e.name, kind: e.kind, difficulty: e.difficulty, equipment: e.equipment, formCheck: e.hasFormCoach })),
    programs: rank(PROGRAMS, (p) => `${p.name} ${p.description} ${p.days.map((d) => d.label).join(' ')} program plan`)
      .slice(0, 4).map((p) => ({ id: p.id, name: p.name, days: p.days.map((d, i) => `${i + 1}: ${d.label}`) })),
    myRoutines: rank(get('workouts'), (w) => `${w.name} my routine saved`).slice(0, 5).map((w) => ({ id: w.id, name: w.name, days: w.days })),
  }
}
const mealTypeNow = (): MealType => {
  const h = new Date().getHours()
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner'
}

function todaySummary() {
  const meals = get('meals').filter((m) => m.date === today())
  const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') => meals.reduce((s, m) => s + m[k], 0)
  return {
    meals: meals.map(({ name, type, calories }) => ({ name, type, calories })),
    totals: { calories: sum('calories'), proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG') },
    log: getLog(),
    targets: get('profile')?.targets ?? null,
  }
}

/** Runs one coach tool call. Exported so the tools can be tried from the console in development. */
export function runTool(call: FunctionCall): Record<string, unknown> {
  const a = (call.args ?? {}) as Record<string, unknown>
  switch (call.name) {
    case 'log_meal': {
      const now = new Date()
      const type = (['breakfast', 'lunch', 'dinner', 'snack'] as const).find((t) => t === a.mealType) ?? mealTypeNow()
      upsert('meals', {
        id: newId(), date: today(now), time: now.toTimeString().slice(0, 5), type,
        name: String(a.name ?? 'Meal').slice(0, 80), servingSize: String(a.servingSize ?? '').slice(0, 80),
        calories: n(a.calories), proteinG: n(a.proteinG), carbsG: n(a.carbsG), fatG: n(a.fatG), fiberG: n(a.fiberG),
        source: 'manual',
      })
      return { ok: true, loggedAs: type, today: todaySummary().totals }
    }
    case 'update_daily_log': {
      const log = getLog()
      const patch: Parameters<typeof updateLog>[0] = {}
      if (a.addWaterMl != null) patch.waterMl = log.waterMl + n(a.addWaterMl)
      if (a.sleepHours != null) patch.sleepHours = Math.min(24, Math.max(0, Number(a.sleepHours) || 0))
      if (a.steps != null) patch.steps = n(a.steps)
      if (a.weightKg != null) patch.weightKg = Math.round((Number(a.weightKg) || 0) * 10) / 10
      updateLog(patch)
      return { ok: true, log: getLog() }
    }
    case 'get_today_summary':
      return todaySummary()
    case 'open_page': {
      const path = PAGES[String(a.page)]
      if (!path) return { ok: false, error: 'unknown page' }
      go(path)
      return { ok: true }
    }
    case 'start_form_check': {
      const ex = EXERCISES.find((e) => e.id === a.exercise)
      if (!ex) return { ok: false, error: 'no form rules for that exercise' }
      go(`/vision-coach?exercise=${ex.id}&autostart=1`)
      return { ok: true, exercise: ex.name }
    }
    case 'read_screen':
      return readScreen()
    case 'tap':
      return tap({ index: num(a.index), name: str(a.name), confirmed: a.confirmed === true })
    case 'type_text':
      return typeInto({ index: num(a.index), name: str(a.name), text: String(a.text ?? '') })
    case 'scroll':
      return scroll(String(a.direction))
    case 'go_back':
      history.back()
      return { ok: true }
    case 'find_in_library':
      return findInLibrary(String(a.query ?? ''))
    case 'open_exercise': {
      const ex = LIBRARY.find((e) => e.id === a.id)
      if (!ex) return { ok: false, error: 'unknown id; use find_in_library' }
      go(`${ex.kind === 'yoga' ? '/yoga' : '/workouts'}?exercise=${ex.id}`)
      return { ok: true, opened: ex.name }
    }
    case 'start_workout': {
      const id = String(a.id ?? '')
      if (a.type === 'exercise') {
        const ex = LIBRARY.find((e) => e.id === id)
        if (!ex) return { ok: false, error: 'unknown exercise id' }
        go(`/workouts?start=exercise:${id}`)
        return { ok: true, started: ex.name }
      }
      if (a.type === 'program') {
        const prog = PROGRAMS.find((p) => p.id === id)
        const day = Math.max(1, Math.round(Number(a.day) || 1))
        if (!prog?.days[day - 1]) return { ok: false, error: `unknown program or day; it has ${prog?.days.length ?? 0} days` }
        go(`/routines?start=program:${id}:${day - 1}`)
        return { ok: true, started: `${prog.name}: ${prog.days[day - 1].label}` }
      }
      const w = get('workouts').find((x) => x.id === id)
      if (!w?.items.length) return { ok: false, error: 'unknown or empty routine' }
      go(`/routines?start=workout:${id}`)
      return { ok: true, started: w.name }
    }
    case 'end_conversation':
      setTimeout(stopVoice, 2500) // let the goodbye finish playing
      return { ok: true }
    default:
      return { ok: false, error: `unknown tool ${call.name}` }
  }
}

function instructions() {
  return `You are SwasthFit Coach, the friendly, hands-free voice fitness and nutrition coach inside the SwasthFit app. You are NOT a doctor.
- Speak naturally and briefly (1–3 sentences). Reply in the language the user speaks (English, Hindi, Kannada, etc.).
- You can operate the whole app by voice. Logging: log_meal, update_daily_log, get_today_summary. Going places: open_page, open_exercise, start_workout (find ids with find_in_library), start_form_check, go_back. Anything else on screen: read_screen to see it, then tap, type_text or scroll. Act whenever the user asks, then confirm in one short sentence.
- The user cannot see your tool calls: after navigating, say where you are. If a tap needs confirmation, ask the user first.
- When logging food, estimate realistic portions and nutrition yourself; ask only if the food is unclear.
- Give practical, safe, encouraging advice on workouts, form, Indian and global food, sleep and recovery, using the user's data below.
- Never diagnose, prescribe medicines, or advise on medical conditions, injuries, pregnancy or eating disorders: tell the user to see a doctor.
- If the user mentions chest pain, fainting or severe pain, tell them to stop exercising and seek medical help immediately.
${APP_CONTEXT}

Current time: ${new Date().toString()}
User data (JSON): ${JSON.stringify(coachContext()).slice(0, 6000)}`
}

// ---------- audio ----------

// Collects mic samples on the audio thread and posts them to the page every ~100 ms.
const WORKLET = `class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.buf = []; this.len = 0 }
  process(inputs) {
    const ch = inputs[0][0]
    if (ch) { this.buf.push(ch.slice()); this.len += ch.length }
    if (this.len >= sampleRate / 10) {
      const out = new Float32Array(this.len); let o = 0
      for (const b of this.buf) { out.set(b, o); o += b.length }
      this.port.postMessage(out, [out.buffer]); this.buf = []; this.len = 0
    }
    return true
  }
}
registerProcessor('mic', Mic)`

function toBase64Pcm(f: Float32Array): string {
  const pcm = new Int16Array(f.length)
  for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-1, Math.min(1, f[i])) * 0x7fff
  const bytes = new Uint8Array(pcm.buffer)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

class Player {
  ctx = new AudioContext({ sampleRate: 24000 }) // Gemini Live speaks 24 kHz 16-bit PCM
  private at = 0
  private sources = new Set<AudioBufferSourceNode>()
  onIdle = () => {}

  play(b64: string) {
    const bin = atob(b64)
    const pcm = new Int16Array(bin.length / 2)
    for (let i = 0; i < pcm.length; i++) pcm[i] = (bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) << 16 >> 16
    const buf = this.ctx.createBuffer(1, pcm.length, 24000)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.ctx.destination)
    this.at = Math.max(this.at, this.ctx.currentTime + 0.05)
    src.start(this.at)
    this.at += buf.duration
    this.sources.add(src)
    src.onended = () => {
      this.sources.delete(src)
      if (!this.sources.size) this.onIdle()
    }
  }

  /** The user talked over the coach: drop everything queued. */
  clear() {
    this.sources.forEach((s) => { s.onended = null; s.stop() })
    this.sources.clear()
    this.at = 0
    this.onIdle()
  }
}

// ---------- session ----------

interface Run { session?: Session; stream?: MediaStream; mic?: AudioContext; player?: Player; stopped: boolean }
let run: Run | null = null

export async function startVoice() {
  if (run) return
  const r: Run = (run = { stopped: false })
  update({ state: 'connecting', error: '', lines: [] })
  try {
    // Create both audio contexts inside the tap that started this, so the browser lets them run.
    r.player = new Player()
    r.player.onIdle = () => { if (snap.state === 'speaking') update({ state: 'listening' }) }
    r.mic = new AudioContext()
    void r.player.ctx.resume()
    void r.mic.resume()
    r.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    })

    const [{ GoogleGenAI }, { token, model }] = await Promise.all([import('@google/genai'), liveToken()])
    if (r.stopped) return
    const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1beta' } })
    r.session = await ai.live.connect({
      model,
      config: {
        responseModalities: ['AUDIO' as never],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        systemInstruction: instructions(),
        tools: [{ functionDeclarations: TOOLS }],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        contextWindowCompression: { slidingWindow: {} }, // lifts the 15-minute audio session limit
      },
      callbacks: {
        onmessage: (m) => onMessage(r, m),
        onerror: (e) => fail(r, `Voice connection error: ${e.message || 'unknown'}`),
        onclose: (e) => { if (!r.stopped) fail(r, e.reason ? `Voice session ended: ${e.reason}` : 'Voice session ended.') },
      },
    })
    if (r.stopped) { r.session.close(); return }

    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
    await r.mic.audioWorklet.addModule(url)
    URL.revokeObjectURL(url)
    const node = new AudioWorkletNode(r.mic, 'mic')
    const mime = `audio/pcm;rate=${r.mic.sampleRate}` // Gemini resamples when the rate is stated
    node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (!snap.muted && !r.stopped) r.session?.sendRealtimeInput({ audio: { data: toBase64Pcm(e.data), mimeType: mime } })
    }
    r.mic.createMediaStreamSource(r.stream).connect(node)
    update({ state: 'listening' })
    // Greet so the user knows it is live.
    r.session.sendRealtimeInput({ text: 'Greet me in one short sentence and ask how you can help.' })
  } catch (e) {
    const denied = e instanceof DOMException && e.name === 'NotAllowedError'
    fail(r, denied ? 'Microphone permission was denied. Allow it in your browser settings and try again.' : e instanceof Error ? e.message : String(e))
  }
}

function onMessage(r: Run, m: LiveServerMessage) {
  if (r.stopped) return
  const c = m.serverContent
  if (c?.interrupted) r.player?.clear()
  for (const p of c?.modelTurn?.parts ?? []) {
    if (p.inlineData?.data) {
      r.player?.play(p.inlineData.data)
      if (snap.state !== 'speaking') update({ state: 'speaking' })
    }
  }
  if (c?.inputTranscription?.text) addLine('you', c.inputTranscription.text)
  if (c?.outputTranscription?.text) addLine('coach', c.outputTranscription.text)
  if (m.toolCall?.functionCalls?.length) {
    const functionResponses = m.toolCall.functionCalls.map((call) => {
      let response: Record<string, unknown>
      try {
        response = runTool(call)
      } catch (e) {
        response = { ok: false, error: e instanceof Error ? e.message : String(e) }
      }
      return { id: call.id, name: call.name, response }
    })
    r.session?.sendToolResponse({ functionResponses })
  }
  if (m.goAway) addLine('coach', ' (Session ending soon. Tap the mic again to continue.)')
}

function fail(r: Run, error: string) {
  cleanup(r)
  update({ state: 'error', error })
}

function cleanup(r: Run) {
  r.stopped = true
  r.stream?.getTracks().forEach((t) => t.stop())
  r.mic?.close().catch(() => {})
  r.player?.ctx.close().catch(() => {})
  try { r.session?.close() } catch { /* already closed */ }
  if (run === r) run = null
}

export function stopVoice() {
  if (run) cleanup(run)
  update({ state: 'off', muted: false })
}

export const toggleMute = () => update({ muted: !snap.muted })

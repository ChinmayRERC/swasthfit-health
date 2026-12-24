// SwasthFit agent: one Google Gemini Live session (speech-to-speech, gemini-live-1) that runs the app.
// - Voice: mic audio streams in, the coach answers out loud; you can talk over it.
// - Text: the AI Coach page types into the SAME session (sendText), so voice and chat are one conversation.
// - Camera: during Vision Coach, frames go to the coach at 1 per second (attachCamera) so it can coach form live.
// - Tools: agentTools.ts, everything the coach can do inside the app (and nothing outside it).
// - Survives drops: session resumption + automatic reconnect (goAway, network blips, the 15-minute limit).
// Audio/video go straight from the browser to Google with a one-use token from the live-token Edge Function.
import type { FunctionCall, LiveServerMessage, Session } from '@google/genai'
import { APP_CONTEXT } from './appContext'
import { actionLabel, PAGES, runTool, setEndSession, setNavigator, TOOLS } from './agentTools'
import { coachContext, liveToken } from './ai'



export type VoiceState = 'off' | 'connecting' | 'listening' | 'speaking' | 'reconnecting' | 'error'
export interface Line { who: 'you' | 'coach' | 'action'; text: string }
export interface Snapshot {
  state: VoiceState
  /** voice: mic on. text: typed chat only (no mic). */
  mode: 'voice' | 'text'
  muted: boolean
  /** In text mode, play the coach's voice too. */
  speakReplies: boolean
  camera: boolean
  lines: Line[]
  error: string
}

// ---------- state shared with the UI ----------

let snap: Snapshot = { state: 'off', mode: 'voice', muted: false, speakReplies: false, camera: false, lines: [], error: '' }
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
export const setVoiceNavigator = setNavigator

function addLine(who: Line['who'], text: string) {
  if (!text) return
  const lines = snap.lines.slice()
  const last = lines.at(-1)
  if (who !== 'action' && last?.who === who) lines[lines.length - 1] = { who, text: last.text + text } // transcripts arrive in pieces
  else lines.push({ who, text })
  update({ lines: lines.slice(-60) })
}
export const clearLines = () => update({ lines: [] })

function instructions() {
  return `You are SwasthFit Coach, the friendly fitness and nutrition coach that runs inside the SwasthFit app. You are NOT a doctor.
- You are one agent across voice, typed chat and the camera. Speak naturally and briefly (1–3 sentences). Reply in the language the user uses (English, Hindi, Kannada, etc.).
- You control the app for the user. When they ask for something, DO it with your tools, then confirm in one short sentence. Never say you cannot open, tap or change things in the app.
- Your world is the SwasthFit app only: its pages, the user's data in it, and the camera during a form check. You have no internet, email, phone or other apps; if asked, say you can only help inside SwasthFit.
- Tools: food (log_meal, list_meals, edit_meal, delete_meal, log_food_photo), daily numbers (update_daily_log, get_today_summary, get_daily_log, get_progress), profile and targets (get_profile, update_profile), going places (open_page, go_back), workouts (find_in_library first for ids, open_exercise, start_workout, workout_control, create_routine), camera form check (start_form_check, form_check_control). Anything else on screen: read_screen, then tap, type_text or scroll.
- Messages starting with [app] are notes from the app (which screen is open, rep counts). They are not the user talking: use them, and only speak if useful.
- The user cannot see your tool calls: after navigating, say where you are. Deleting, overwriting the profile and leaving a workout need the user's yes first (then confirmed: true).
- During a camera form check you see the user (1 frame a second) and get rep notes: give short, specific form cues and encouragement, and count with them. Do not describe their body or surroundings beyond form.
- When logging food, estimate realistic Indian or global portions and nutrition yourself; ask only if the food is unclear.
- Never diagnose, prescribe medicines, or advise on medical conditions, injuries, pregnancy or eating disorders: suggest a doctor. Chest pain, fainting or severe pain: tell them to stop and get medical help now.
${APP_CONTEXT}

Current time: ${new Date().toString()}
Open screen: ${location.pathname}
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

/** Phones play the coach through a loudspeaker right next to the mic, so echo cancellation can't keep up. */
const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
/** Loudness (RMS) of real speech over the coach on a phone; the coach's own echo stays well below it. */
const BARGE_IN_RMS = 0.09

class Player {
  // One context at the device's own rate for both playback and the mic: phones (iOS especially) drop or glitch the
  // mic when a second context forces another rate. Gemini's 24 kHz buffers are resampled by the browser.
  ctx = new AudioContext({ latencyHint: 'interactive' })
  private at = 0
  /** Dropping the rest of a reply the user cut off, until the coach's turn ends. */
  skipping = false
  /** Text mode with spoken replies off: the coach still answers (transcript), nothing is played. */
  silent = false
  private sources = new Set<AudioBufferSourceNode>()
  onIdle = () => {}

  /** True while the coach's voice is coming out of the speaker (plus a short tail for room echo). */
  get busy() { return this.sources.size > 0 || this.ctx.currentTime < this.at + 0.3 }

  play(b64: string) {
    if (this.silent || this.skipping) return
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

interface Run {
  session?: Session
  /** Bumped on every (re)connect so callbacks from an old socket are ignored. */
  gen: number
  handle?: string
  stream?: MediaStream
  mic?: AudioContext
  node?: AudioWorkletNode
  source?: MediaStreamAudioSourceNode
  player: Player
  /** Google is still sending the current reply (between its first audio and turnComplete). */
  turnOpen: boolean
  stopped: boolean
  reconnecting: boolean
  greeted: boolean
}
let run: Run | null = null

/** Start (or upgrade to) a hands-free voice session. Call from a tap so the browser allows audio. */
export async function startVoice() {
  if (run && snap.mode === 'voice') return
  if (run) return enableMic(run) // text session already open: just add the mic
  const r = newRun()
  update({ mode: 'voice' })
  try {
    await enableMic(r, false)
    await connect(r)
    if (r.stopped) return
    startMicStream(r)
    update({ state: 'listening' })
    greet(r)
  } catch (e) {
    fail(r, e)
  }
}

/** Type to the coach. Opens a text-only session (no mic) if none is running. */
export async function sendText(text: string) {
  const t = text.trim()
  if (!t) return
  addLine('you', t)
  if (!run) {
    const r = newRun()
    r.greeted = true // the user's message is the opener
    r.player.silent = !snap.speakReplies
    update({ mode: 'text' })
    try {
      await connect(r)
      if (r.stopped) return
      update({ state: 'listening' })
    } catch (e) {
      return fail(r, e)
    }
  }
  run?.session?.sendClientContent({ turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true })
}

/** A note from the app the coach should know about (screen changed, rep counts). `respond` invites a reply. */
export function noteToCoach(text: string, respond = false) {
  const s = run?.session
  if (!s || run?.reconnecting) return
  if (respond) s.sendRealtimeInput({ text: `[app] ${text}` })
  else s.sendClientContent({ turns: [{ role: 'user', parts: [{ text: `[app] ${text}` }] }], turnComplete: false })
}

/** Tell the coach which screen is open (called by the layout on every route change). */
let lastScreen = ''
export function noteScreen(path: string) {
  if (!run || path === lastScreen) return
  lastScreen = path
  const name = Object.entries(PAGES).find(([, p]) => p === path.split('?')[0])?.[0]?.replace(/_/g, ' ') ?? path
  setTimeout(() => {
    const main = document.querySelector('main')
    const headings = main ? Array.from(main.querySelectorAll('h1, h2')).map((h) => h.textContent?.trim()).filter(Boolean).slice(0, 4).join(' | ') : ''
    noteToCoach(`Screen is now ${path} (${name}). Headings: ${headings || 'none'}`)
  }, 700) // let the page render first
}

function newRun(): Run {
  const r: Run = (run = { gen: 0, player: new Player(), turnOpen: false, stopped: false, reconnecting: false, greeted: false })
  r.player.onIdle = () => { if (snap.state === 'speaking') update({ state: 'listening' }) }
  void r.player.ctx.resume() // inside the user's tap, so the browser lets audio play
  lastScreen = location.pathname
  update({ state: 'connecting', error: '', muted: false })
  return r
}

async function enableMic(r: Run, live = true) {
  r.mic = r.player.ctx
  void r.mic.resume()
  r.player.silent = false
  void r.player.ctx.resume()
  try {
    r.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    })
  } catch (e) {
    if (!live) throw e
    update({ error: micError(e) })
    return
  }
  watchMic(r)
  update({ mode: 'voice' })
  if (live) startMicStream(r)
}

/** Phones stop the mic on calls, other apps or route changes: get it back instead of going silent. */
function watchMic(r: Run) {
  const track = r.stream?.getAudioTracks()[0]
  if (!track) return
  track.onended = async () => {
    if (r.stopped) return
    try {
      r.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
      watchMic(r)
      r.source?.disconnect()
      if (r.node && r.mic) { r.source = r.mic.createMediaStreamSource(r.stream); r.source.connect(r.node) }
    } catch (e) {
      fail(r, e)
    }
  }
  r.player.ctx.onstatechange = () => { if (!r.stopped && r.player.ctx.state !== 'running') void r.player.ctx.resume().catch(() => {}) }
}

/** Coming back to the app (or a call ending) leaves the audio paused on phones: resume it. */
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && run && !run.stopped) void run.player.ctx.resume().catch(() => {})
  })

function rms(f: Float32Array) {
  let sum = 0
  for (let i = 0; i < f.length; i++) sum += f[i] * f[i]
  return Math.sqrt(sum / (f.length || 1))
}

/** Stop the coach mid-sentence (tap on the mic, or loud speech over it on a phone). */
export function interruptCoach() {
  const r = run
  if (!r || r.stopped) return
  r.player.skipping = r.turnOpen // drop the rest of this reply only if Google is still sending it
  r.player.clear()
}

async function startMicStream(r: Run) {
  if (!r.mic || !r.stream) return
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
  await r.mic.audioWorklet.addModule(url)
  URL.revokeObjectURL(url)
  const node = new AudioWorkletNode(r.mic, 'mic')
  const mime = `audio/pcm;rate=${r.mic.sampleRate}` // Gemini resamples when the rate is stated
  let loud = 0
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    if (snap.muted || r.stopped || r.reconnecting) return
    // On a phone, hold the mic back while the coach talks so it doesn't hear (and interrupt) itself.
    // Speaking up over it for ~0.3 s still cuts in.
    if (PHONE && r.player.busy && !r.player.silent) {
      loud = rms(e.data) > BARGE_IN_RMS ? loud + 1 : 0
      if (loud < 3) return
      interruptCoach()
    }
    loud = 0
    r.session?.sendRealtimeInput({ audio: { data: toBase64Pcm(e.data), mimeType: mime } })
  }
  r.node = node
  r.source = r.mic.createMediaStreamSource(r.stream)
  r.source.connect(node)
  // Keep the worklet pulling audio on every browser (some only run nodes that reach the speakers); no sound comes out.
  const hush = r.mic.createGain()
  hush.gain.value = 0
  node.connect(hush).connect(r.mic.destination)
}

function greet(r: Run) {
  if (r.greeted) return
  r.greeted = true
  r.session?.sendRealtimeInput({ text: 'Greet me in one short sentence and ask how you can help.' })
}

/** Opens a Live socket, resuming the previous conversation when there is a handle. */
async function connect(r: Run) {
  const gen = ++r.gen
  const [{ GoogleGenAI }, { token, model }] = await Promise.all([import('@google/genai'), liveToken()])
  if (r.stopped) return
  const ai = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1beta' } })
  const session = await ai.live.connect({
    model,
    config: {
      responseModalities: ['AUDIO' as never], // native-audio model; text replies come from the transcript
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
      systemInstruction: instructions(),
      tools: [{ functionDeclarations: TOOLS }],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} }, // lifts the 15-minute (2 with camera) session limits
      sessionResumption: r.handle ? { handle: r.handle } : {},
    },
    callbacks: {
      onmessage: (m) => { if (gen === r.gen) onMessage(r, m) },
      onerror: (e) => { if (gen === r.gen && !r.stopped) void reconnect(r, e.message || 'connection error') },
      onclose: (e) => {
        if (gen !== r.gen || r.stopped) return
        if (/quota|exhausted/i.test(e.reason ?? '')) fail(r, new Error(e.reason)) // retrying will not help
        else void reconnect(r, e.reason || 'connection closed')
      },
    },
  })
  if (r.stopped || gen !== r.gen) { session.close(); return }
  r.session = session
}

/** Reconnects with the resumption handle: up to 3 tries (1 s, 2 s, 4 s apart), keeping mic, player and transcript. */
async function reconnect(r: Run, why: string) {
  if (r.reconnecting || r.stopped) return
  r.reconnecting = true
  const old = r.session
  r.session = undefined
  r.gen++ // ignore anything more from the old socket
  try { old?.close() } catch { /* already closed */ }
  r.player.clear()
  update({ state: 'reconnecting' })
  for (let attempt = 0; attempt < 3 && !r.stopped; attempt++) {
    await new Promise((res) => setTimeout(res, 1000 * 2 ** attempt))
    try {
      await connect(r)
      if (r.session) {
        r.reconnecting = false
        update({ state: 'listening', error: '' })
        if (!r.handle) noteToCoach('The connection dropped and the conversation was reset. Briefly say you are back.', true)
        return
      }
    } catch (e) {
      why = e instanceof Error ? e.message : String(e)
    }
  }
  r.reconnecting = false
  if (!r.stopped) fail(r, new Error(`Lost the connection to the coach (${why}).`))
}

function onMessage(r: Run, m: LiveServerMessage) {
  if (r.stopped) return
  if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) r.handle = m.sessionResumptionUpdate.newHandle
  if (m.goAway) { void reconnect(r, 'session time limit'); return } // Google is about to close: move over early
  const c = m.serverContent
  if (c?.interrupted) r.player.clear()
  if (c?.modelTurn?.parts?.length) r.turnOpen = true
  if (c?.turnComplete || c?.interrupted) { r.turnOpen = false; r.player.skipping = false } // the cut-off reply is over
  for (const p of c?.modelTurn?.parts ?? []) {
    if (p.inlineData?.data) {
      r.player.play(p.inlineData.data)
      if (!r.player.silent && !r.player.skipping && snap.state !== 'speaking') update({ state: 'speaking' })
    }
  }
  if (c?.inputTranscription?.text) addLine('you', c.inputTranscription.text)
  if (c?.outputTranscription?.text) addLine('coach', c.outputTranscription.text)
  if (m.toolCall?.functionCalls?.length) {
    const functionCalls = m.toolCall.functionCalls
    void answer(r, functionCalls)
  }
}

/** Runs the tools in order and sends the results back. */
async function answer(r: Run, calls: FunctionCall[]) {
  const session = r.session
  const functionResponses = []
  for (const call of calls) {
    let response: Record<string, unknown>
    try {
      response = await runTool(call)
    } catch (e) {
      response = { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
    const label = actionLabel(call.name ?? '', call.args as Record<string, unknown>, response)
    if (label) addLine('action', label)
    functionResponses.push({ id: call.id, name: call.name, response })
  }
  if (!r.stopped && r.session === session) session?.sendToolResponse({ functionResponses })
}

// ---------- camera (Vision Coach) ----------

let cam: { timer: number; canvas: HTMLCanvasElement } | null = null

/** Sends the video element's picture to the coach once a second while a session is open. */
export function attachCamera(video: HTMLVideoElement) {
  detachCamera()
  const canvas = document.createElement('canvas')
  const timer = window.setInterval(() => {
    const s = run?.session
    if (!s || run?.reconnecting || !video.videoWidth) return
    canvas.width = Math.min(640, video.videoWidth)
    canvas.height = Math.round((canvas.width * video.videoHeight) / video.videoWidth)
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', 0.6).split(',')[1]
    s.sendRealtimeInput({ video: { data, mimeType: 'image/jpeg' } })
  }, 1000)
  cam = { timer, canvas }
  update({ camera: true })
}

export function detachCamera() {
  if (!cam) return
  clearInterval(cam.timer)
  cam = null
  update({ camera: false })
}

export const voiceActive = () => !!run && !run.stopped

// ---------- stop / mute ----------

function micError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e)
  if (e instanceof DOMException && e.name === 'NotAllowedError') return 'Microphone permission was denied. Allow it in your browser settings and try again.'
  if (/quota|resource.?exhausted|rate limit/i.test(msg)) return 'The coach has used up its free Google Gemini limit for now. Please try again later.'
  return msg
}

function fail(r: Run, e: unknown) {
  cleanup(r)
  update({ state: 'error', error: micError(e) })
}

function cleanup(r: Run) {
  r.stopped = true
  r.gen++
  detachCamera()
  r.stream?.getTracks().forEach((t) => t.stop())
  r.source?.disconnect()
  r.node?.port.close()
  r.player.ctx.close().catch(() => {}) // the mic shares this context
  try { r.session?.close() } catch { /* already closed */ }
  if (run === r) run = null
}

export function stopVoice() {
  if (run) cleanup(run)
  update({ state: 'off', muted: false, mode: 'voice' })
}
setEndSession(stopVoice)

export const toggleMute = () => update({ muted: !snap.muted })

export function setSpeakReplies(on: boolean) {
  update({ speakReplies: on })
  if (run && snap.mode === 'text') {
    run.player.silent = !on
    if (on) void run.player.ctx.resume()
    else run.player.clear()
  }
}

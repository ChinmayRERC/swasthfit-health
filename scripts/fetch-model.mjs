// Downloads the MediaPipe pose model into public/models at build time so the app serves it itself
// (same origin, cached by the service worker). Never fails the build: the app falls back to Google's URL.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const URL_ = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const OUT = 'public/models/pose_landmarker_lite.task'

if (existsSync(OUT)) process.exit(0)
try {
  const res = await fetch(URL_)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  mkdirSync('public/models', { recursive: true })
  writeFileSync(OUT, Buffer.from(await res.arrayBuffer()))
  console.log(`fetch-model: saved ${OUT}`)
} catch (e) {
  console.warn(`fetch-model: could not download the pose model (${e.message}); the app will load it from Google instead`)
}

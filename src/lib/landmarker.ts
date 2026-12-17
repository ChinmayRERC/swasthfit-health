// Loads MediaPipe Pose Landmarker Lite (synopsis 5.4). Runs fully in the browser; video never leaves the device.
// The wasm runtime is bundled from node_modules (always matches the installed version, no CDN needed).
import { PoseLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

// Our own copy first (downloaded at build time by scripts/fetch-model.mjs), then Google's hosted model (~5.5 MB).
const MODELS = [
  '/models/pose_landmarker_lite.task',
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
]

export async function createLandmarker(delegate: 'GPU' | 'CPU' = 'GPU'): Promise<PoseLandmarker> {
  let last: unknown
  for (const modelAssetPath of MODELS) {
    for (const d of delegate === 'GPU' ? (['GPU', 'CPU'] as const) : (['CPU'] as const)) {
      try {
        return await PoseLandmarker.createFromOptions(
          { wasmLoaderPath, wasmBinaryPath },
          { baseOptions: { modelAssetPath, delegate: d }, runningMode: 'VIDEO', numPoses: 1 },
        )
      } catch (e) {
        last = e
        console.warn(`swasthfit: pose model ${modelAssetPath} on ${d} failed`, e)
      }
    }
  }
  throw last
}

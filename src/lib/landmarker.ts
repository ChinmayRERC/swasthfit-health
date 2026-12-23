// Loads MediaPipe Pose Landmarker Lite (synopsis 5.4). Runs fully in the browser; video never leaves the device.
// The wasm runtime is bundled from node_modules (always matches the installed version, no CDN needed).
import { PoseLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

// Google's hosted model (~5.5 MB); the service worker caches it after first use.
// shortcut: for demos on bad Wi-Fi, download it to public/models/ and point this at that file.
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

/** numPoses: how many people to find (the coach finds a few and follows one, see personLock.ts). */
export async function createLandmarker(numPoses = 1): Promise<PoseLandmarker> {
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses },
    )
  try {
    return await make('GPU')
  } catch {
    return make('CPU') // some phones have no usable WebGL
  }
}

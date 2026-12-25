// Loads MediaPipe Pose Landmarker (synopsis 5.4). Runs fully in the browser; video never leaves the device.
// The wasm runtime is bundled from node_modules (always matches the installed version, no CDN needed).
import { PoseLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

// Google's hosted models; the service worker caches them after first use.
// full (9.4 MB) finds joints more reliably than lite (5.8 MB), most of all when the body is side-on or partly hidden.
// The coach starts with full and drops to lite on phones too slow for it (useCameraCoach.ts).
const BASE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker'
const MODEL = {
  full: `${BASE}/pose_landmarker_full/float16/1/pose_landmarker_full.task`,
  lite: `${BASE}/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
}

/** numPoses: how many people to find (the coach finds a few and follows one, see personLock.ts). */
export async function createLandmarker(numPoses = 1, model: keyof typeof MODEL = 'full'): Promise<PoseLandmarker> {
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: { modelAssetPath: MODEL[model], delegate },
        runningMode: 'VIDEO',
        numPoses,
        // A little below the 0.5 defaults: keeps following a person whose body is partly hidden or side-on,
        // instead of losing them and searching again. Low-visibility joints are handled in pose.ts and stabilize.ts.
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      },
    )
  try {
    return await make('GPU')
  } catch {
    return make('CPU') // some phones have no usable WebGL
  }
}

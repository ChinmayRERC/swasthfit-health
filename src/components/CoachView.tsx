// The camera picture with the live count, cues and setup help on top. Used by Vision Coach and the workout player.
import type { PointerEvent, ReactNode } from 'react'
import type { CameraCoach } from '../lib/useCameraCoach'
import Icon from './Icon'

const pill = { padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,.5)', color: '#fff', fontSize: 13, fontWeight: 700, border: 0 } as const

interface Props {
  coach: CameraCoach
  /** Target for this set, shown as "7 / 10". */
  goal?: { reps?: number; holdSec?: number }
  /** Big text over the picture instead of the count (e.g. a rest timer). */
  banner?: string
  setupTip?: string
  /** Full screen: the camera fills the screen and `children` (the page's buttons) sit along the bottom. */
  full?: boolean
  /** Shows the full-screen button; called to switch between full screen and normal. */
  onFullscreen?: () => void
  children?: ReactNode
}

export default function CoachView({ coach, goal, banner, setupTip, full = false, onFullscreen, children }: Props) {
  const { live, status, facing } = coach
  const running = status === 'running'
  const mirror = facing === 'user' ? 'scaleX(-1)' : undefined // selfie view; the overlay is mirrored the same way
  const hold = live.mode === 'hold'
  const count = hold ? `${live.holdSec}s` : String(live.reps)
  const of = hold ? goal?.holdSec && ` / ${goal.holdSec}s` : goal?.reps && ` / ${goal.reps}`

  // Tap someone in the picture to coach them instead (when the coach picked the wrong person).
  const tap = (ev: PointerEvent<HTMLDivElement>) => {
    const v = coach.videoRef.current
    if (!running || !v?.videoWidth || (ev.target as HTMLElement).closest('button')) return
    const r = ev.currentTarget.getBoundingClientRect()
    const k = Math.max(r.width / v.videoWidth, r.height / v.videoHeight) // object-fit: cover
    const x = (ev.clientX - r.left - (r.width - v.videoWidth * k) / 2) / (v.videoWidth * k)
    const y = (ev.clientY - r.top - (r.height - v.videoHeight * k) / 2) / (v.videoHeight * k)
    coach.chooseAt(x, y)
  }

  const otherSide = facing === 'user' ? 'back' : 'front'
  return (
    <div className={`coach-shell${full ? ' is-full' : ''}`}>
    <div className="coach-view" onPointerUp={tap}>
      <video ref={coach.videoRef} playsInline muted style={{ transform: mirror }} />
      <canvas ref={coach.canvasRef} style={{ transform: mirror }} />

      {running && !banner && (
        <div className="coach-count" aria-live="polite">
          <b>{count}<small>{of}</small></b>
          <span>{hold ? 'held' : live.partials ? `reps · ${live.partials} half` : 'reps'}</span>
        </div>
      )}
      {running && banner && <div className="coach-banner">{banner}</div>}

      <div className="coach-corner">
        {running && coach.canSwitch && (
          <button type="button" className="coach-round" onClick={() => void coach.switchCamera()} aria-label={`Switch to the ${otherSide} camera`} title={`Switch to the ${otherSide} camera`}>
            <Icon name="flip" size={22} />
          </button>
        )}
        {onFullscreen && (
          <button type="button" className="coach-round is-label" onClick={onFullscreen} aria-pressed={full}>
            <Icon name={full ? 'shrink' : 'expand'} size={20} /><span>{full ? 'Exit full screen' : 'Full screen'}</span>
          </button>
        )}
      </div>

      {running && (
        <div className="coach-tools">
          {live.match !== undefined && <span style={pill}>Pose match <span style={{ color: 'var(--saffron)' }}>{live.match}%</span></span>}
          {live.tracking && <span style={pill}>Following your {live.tracking}</span>}
          {live.others > 0 && (
            <span style={pill} title="Tap a person in the picture to coach them instead">
              {live.lost ? 'Tap yourself to be coached' : `Coaching you · ${live.others} other${live.others > 1 ? 's' : ''} ignored`}
            </span>
          )}
          <button type="button" style={pill} onClick={() => coach.setSpeak(!coach.speak)} aria-pressed={coach.speak} title="Say the count out loud">
            <Icon name="mic" size={14} /> {coach.speak ? 'Voice count on' : 'Voice count off'}
          </button>
        </div>
      )}

      {running && live.cue && !banner && <div role="status" aria-live="polite" className={`coach-cue${live.ready ? '' : ' setup'}`}>{live.cue}</div>}

      {status === 'idle' && (
        <div className="coach-idle">
          <Icon name="camera" size={40} />
          <p>{setupTip ?? 'Prop your phone up 2–3 m away with your whole body in view.'}</p>
          <p style={{ fontSize: 13, opacity: 0.8 }}>Video stays on your device.</p>
          {coach.canSwitch && (
            <div className="coach-facing" role="group" aria-label="Which camera">
              <button type="button" aria-pressed={facing === 'user'} onClick={() => void coach.chooseCamera('user')}>Front camera</button>
              <button type="button" aria-pressed={facing === 'environment'} onClick={() => void coach.chooseCamera('environment')}>Back camera</button>
            </div>
          )}
        </div>
      )}
      {status === 'loading' && <div className="coach-idle"><p>Starting the camera…</p></div>}
    </div>
    {full && (
      <div className="coach-bottom">
        {coach.error && <p role="alert" className="coach-error">{coach.error}</p>}
        {children}
      </div>
    )}
    </div>
  )
}

// Self-check for the landmark stabilizer and for counting accuracy on simulated, damaged camera data. Run: npm test
import assert from 'node:assert/strict'
import { Stabilizer } from './stabilize.ts'
import { simulate, type SimMove } from './poseSim.ts'
import { makeBody, RepCounter } from './pose.ts'
import { EXERCISES } from './exercises.ts'
import { AutoReps, readAngles } from './autoCoach.ts'

const pts = (x: number) => Array.from({ length: 33 }, () => ({ x, y: 0, z: 0 }))
const vis = (v: number) => Array(33).fill(v)

// Jitter is smoothed: a still point that shakes by ±1 cm moves much less after the filter.
{
  const s = new Stabilizer()
  let spread = 0
  for (let i = 0; i < 60; i++) {
    const out = s.update(pts(i % 2 ? 0.01 : -0.01), vis(0.9), i * 66)
    if (i > 10) spread = Math.max(spread, Math.abs(out.world[0].x))
  }
  assert.ok(spread < 0.006, `jitter ${spread}`)
}
// A short dropout keeps the last good position; a long one lets the joint go.
{
  const s = new Stabilizer()
  for (let i = 0; i < 10; i++) s.update(pts(0), vis(0.9), i * 66)
  const short = s.update(pts(0.5), vis(0.1), 10 * 66)
  assert.ok(short.vis[0] >= 0.5 && Math.abs(short.world[0].x) < 0.05, 'short dropout bridged')
  let last = short
  for (let i = 11; i < 25; i++) last = s.update(pts(0.5), vis(0.1), i * 66)
  assert.ok(last.vis[0] < 0.5, 'long dropout reported as hidden')
}
// A one-frame jump of a metre is a bad guess, not movement.
{
  const s = new Stabilizer()
  for (let i = 0; i < 10; i++) s.update(pts(0), vis(0.9), i * 66)
  const out = s.update(pts(1), vis(0.9), 10 * 66)
  assert.ok(Math.abs(out.world[0].x) < 0.05, 'jump ignored')
}

// Accuracy floor on simulated side-on sets (far side hidden, joints dropping out, jitter).
// Before this change the coach counted 0% of these correctly; keep it at 90% or better.
const sets = (move: SimMove, pipe: 'rule' | 'auto', n = 40) => {
  let exact = 0
  for (let i = 0; i < n; i++) {
    const reps = 5 + (i % 8)
    const frames = simulate(move, { view: 'side', reps, seed: 7919 * i + move.length })
    const rule = EXERCISES.find((e) => e.id === move)!
    const rc = new RepCounter(rule.reps!), ar = new AutoReps(move === 'bicep-curl' ? ['elbow'] : ['knee', 'hip'])
    const s = new Stabilizer()
    let side: 'left' | 'right' | undefined
    for (const f of frames) {
      const o = s.update(f.world, f.vis, f.t)
      const b = makeBody(o.world, o.vis, side)
      side = b.side
      if (pipe === 'rule' && b.seen(rule.need)) rc.update(rule.reps!.metric(b))
      if (pipe === 'auto' && b.seen(['shoulder', 'hip'], 0.4)) ar.update(readAngles(b), f.t)
    }
    if ((pipe === 'rule' ? rc.reps : ar.reps) === reps) exact++
  }
  return exact / n
}
for (const move of ['squat', 'push-up', 'bicep-curl'] as const)
  for (const pipe of ['rule', 'auto'] as const) {
    const acc = sets(move, pipe)
    assert.ok(acc >= 0.9, `${move} ${pipe}: ${Math.round(acc * 100)}% exact`)
  }
console.log('stabilize + side-on accuracy: all checks passed')

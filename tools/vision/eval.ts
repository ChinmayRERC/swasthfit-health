// Measures how often the Vision Coach counts the right number of reps on simulated camera data.
// Run: node --experimental-strip-types --no-warnings tools/vision/eval.ts [path/to/lib]
// With a path, it measures that copy of src/lib (used to compare against the old code).
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { simulate, type SimMove } from '../../src/lib/poseSim.ts'

const dir = resolve(process.argv[2] ?? 'src/lib')
const pose = await import(`${dir}/pose.ts`)
const ex = await import(`${dir}/exercises.ts`)
const auto = await import(`${dir}/autoCoach.ts`)
const stab = existsSync(`${dir}/stabilize.ts`) ? await import(`${dir}/stabilize.ts`) : undefined

type Pipe = 'rule' | 'auto'
function count(move: SimMove, view: 'side' | 'front', reps: number, seed: number, pipe: Pipe, noise: number) {
  const frames = simulate(move, { view, reps, seed, noise })
  const rule = ex.EXERCISES.find((e: { id: string }) => e.id === move)
  const counter = new pose.RepCounter(rule.reps)
  const ar = new auto.AutoReps(move === 'bicep-curl' ? ['elbow'] : move === 'push-up' ? ['elbow', 'shoulder'] : ['knee', 'hip'])
  const s = stab ? new stab.Stabilizer() : undefined
  let side: 'left' | 'right' | undefined
  for (const f of frames) {
    let world = f.world, vis = f.vis
    if (s) ({ world, vis } = s.update(f.world, f.vis, f.t))
    const body = pose.makeBody(world, vis, side)
    side = body.side
    if (pipe === 'rule') {
      const ok = body.seen ? body.seen(rule.need) : body.visible(rule.need)
      if (ok) counter.update(rule.reps.metric(body))
    } else {
      const ok = body.seen ? body.seen(['shoulder', 'hip'], 0.4) : body.visible(['shoulder', 'hip'], 0.4)
      if (ok) ar.update(auto.readAngles(body), f.t)
    }
  }
  return pipe === 'rule' ? counter.reps : ar.reps
}

const N = 150
const rows: string[] = []
let total = 0, exact = 0, absErr = 0
for (const noise of [1, 1.6])
  for (const view of ['side', 'front'] as const)
    for (const move of ['squat', 'push-up', 'bicep-curl'] as const)
      for (const pipe of ['rule', 'auto'] as const) {
        let ok = 0, err = 0, over = 0, under = 0
        for (let i = 0; i < N; i++) {
          const reps = 5 + (i % 8), seed = 1000 * i + move.length * 7 + (view === 'side' ? 1 : 2) + noise * 13 + (pipe === 'rule' ? 0 : 5)
          const got = count(move, view, reps, seed, pipe, noise)
          if (got === reps) ok++
          err += Math.abs(got - reps)
          if (got > reps) over++
          if (got < reps) under++
        }
        total += N; exact += ok; absErr += err
        rows.push(`${noise === 1 ? 'normal' : 'heavy '}  ${view.padEnd(5)}  ${move.padEnd(10)}  ${pipe.padEnd(4)}  exact ${((100 * ok) / N).toFixed(0).padStart(3)}%   mean error ${(err / N).toFixed(2)} reps   too many ${over}  too few ${under}`)
      }
console.log(rows.join('\n'))
console.log(`\nALL  exact ${((100 * exact) / total).toFixed(1)}%   mean error ${(absErr / total).toFixed(2)} reps   (${total} sets)`)

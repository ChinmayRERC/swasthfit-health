// Body map (synopsis 5.8): colours each muscle group by how many sets trained it this week.
import type { Muscle } from '../types'
import { MUSCLES } from '../lib/library'

type Shape = { m: Muscle } & ({ c: [number, number, number] } | { e: [number, number, number, number] } | { r: [number, number, number, number] } | { p: string })

// Front figure (left) and back figure (right, shifted by 160). Simple shapes, not anatomy-exact.
const FRONT: Shape[] = [
  { m: 'neck', r: [63, 40, 14, 10] }, { m: 'shoulders', c: [40, 62, 11] }, { m: 'shoulders', c: [100, 62, 11] },
  { m: 'chest', r: [50, 55, 40, 28] }, { m: 'biceps', e: [34, 92, 7, 15] }, { m: 'biceps', e: [106, 92, 7, 15] },
  { m: 'forearms', e: [30, 125, 6, 16] }, { m: 'forearms', e: [110, 125, 6, 16] },
  { m: 'obliques', r: [47, 88, 10, 38] }, { m: 'obliques', r: [83, 88, 10, 38] }, { m: 'abs', r: [58, 86, 24, 44] },
  { m: 'hip-flexors', r: [52, 132, 14, 12] }, { m: 'hip-flexors', r: [74, 132, 14, 12] },
  { m: 'abductors', e: [44, 150, 6, 12] }, { m: 'abductors', e: [96, 150, 6, 12] },
  { m: 'quadriceps', e: [58, 182, 11, 30] }, { m: 'quadriceps', e: [82, 182, 11, 30] },
  { m: 'adductors', e: [66, 170, 4, 18] }, { m: 'adductors', e: [74, 170, 4, 18] },
]
const BACK: Shape[] = [
  { m: 'neck', r: [63, 40, 14, 8] }, { m: 'traps', p: '55,48 85,48 96,62 44,62' },
  { m: 'shoulders', c: [40, 62, 11] }, { m: 'shoulders', c: [100, 62, 11] }, { m: 'upper-back', r: [50, 62, 40, 34] },
  { m: 'triceps', e: [34, 92, 7, 15] }, { m: 'triceps', e: [106, 92, 7, 15] },
  { m: 'forearms', e: [30, 125, 6, 16] }, { m: 'forearms', e: [110, 125, 6, 16] }, { m: 'lower-back', r: [56, 98, 28, 30] },
  { m: 'abductors', e: [44, 145, 5, 10] }, { m: 'abductors', e: [96, 145, 5, 10] },
  { m: 'glutes', e: [60, 145, 12, 13] }, { m: 'glutes', e: [80, 145, 12, 13] },
  { m: 'hamstrings', e: [58, 188, 10, 27] }, { m: 'hamstrings', e: [82, 188, 10, 27] },
  { m: 'calves', e: [58, 240, 8, 22] }, { m: 'calves', e: [82, 240, 8, 22] },
]
const SILHOUETTE = (
  <g fill="rgba(127,127,127,.18)">
    <circle cx={70} cy={24} r={15} />
    <rect x={36} y={50} width={68} height={96} rx={20} />
    <rect x={22} y={60} width={18} height={84} rx={9} /><rect x={100} y={60} width={18} height={84} rx={9} />
    <rect x={45} y={140} width={24} height={130} rx={10} /><rect x={71} y={140} width={24} height={130} rx={10} />
  </g>
)

const label = (m: Muscle) => MUSCLES.find((x) => x.id === m)?.label ?? m

export default function BodyMap({ sets }: { sets: Partial<Record<Muscle, number>> }) {
  const max = Math.max(1, ...Object.values(sets).map((v) => v ?? 0))
  const draw = (s: Shape, i: number) => {
    const n = sets[s.m] ?? 0
    const props = { fill: n ? '#16a34a' : 'rgba(127,127,127,.25)', fillOpacity: n ? 0.25 + 0.75 * (n / max) : 1, stroke: 'rgba(0,0,0,.15)' }
    const tip = <title>{`${label(s.m)}: ${n} sets`}</title>
    if ('c' in s) return <circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} {...props}>{tip}</circle>
    if ('e' in s) return <ellipse key={i} cx={s.e[0]} cy={s.e[1]} rx={s.e[2]} ry={s.e[3]} {...props}>{tip}</ellipse>
    if ('r' in s) return <rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={5} {...props}>{tip}</rect>
    return <polygon key={i} points={s.p} {...props}>{tip}</polygon>
  }
  const trained = MUSCLES.filter((m) => sets[m.id]).sort((a, b) => (sets[b.id] ?? 0) - (sets[a.id] ?? 0))

  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <svg viewBox="0 0 300 280" width={300} style={{ maxWidth: '100%' }} role="img"
        aria-label={`Muscles trained this week: ${trained.map((m) => `${m.label} ${sets[m.id]} sets`).join(', ') || 'none yet'}`}>
        <g>{SILHOUETTE}{FRONT.map(draw)}<text x={70} y={278} fontSize={10} textAnchor="middle" fill="currentColor">Front</text></g>
        <g transform="translate(160 0)">{SILHOUETTE}{BACK.map(draw)}<text x={70} y={278} fontSize={10} textAnchor="middle" fill="currentColor">Back</text></g>
      </svg>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
        {trained.length ? trained.map((m) => <li key={m.id}>{m.label}: {sets[m.id]} sets</li>) : <li>No workouts this week yet.</li>}
      </ul>
    </div>
  )
}

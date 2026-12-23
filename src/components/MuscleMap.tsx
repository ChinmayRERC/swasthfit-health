// Tap a muscle to find exercises for it. The picture is line-art anatomy drawn as SVG (lib/bodyArt.ts):
// every muscle is its own shape, so taps, hover and the highlight all come from the drawing itself.
import { useMemo, useState } from 'react'
import type { Muscle } from '../types'
import { MUSCLES } from '../lib/library'
import { useStore } from '../lib/store'
import { bodyArt, type Sex, type Side } from '../lib/bodyArt'

const ORDER: Muscle[] = ['neck', 'traps', 'shoulders', 'chest', 'biceps', 'triceps', 'forearms', 'upper-back', 'lower-back', 'abs', 'obliques',
  'hip-flexors', 'glutes', 'abductors', 'adductors', 'quadriceps', 'hamstrings', 'calves']
const label = (m: Muscle) => MUSCLES.find((x) => x.id === m)?.label ?? m

function View({ sex, side, selected, hover, onHover, onPick }: {
  sex: Sex; side: Side; selected?: Muscle; hover?: Muscle; onHover: (m?: Muscle) => void; onPick: (m: Muscle) => void
}) {
  const art = useMemo(() => bodyArt(sex, side), [sex, side])
  return (
    <figure className="muscle-view">
      <figcaption>{side === 'front' ? 'FRONT' : 'BACK'}</figcaption>
      <svg className="muscle-figure" viewBox="8 2 184 446" role="img" aria-label={`${sex} body, ${side}`} onPointerLeave={() => onHover(undefined)}>
        <path className="body-base" d={art.silhouette} />
        {art.muscles.map((m, i) => (
          <path key={i} d={m.d} className={`muscle${m.muscle === selected ? ' is-on' : m.muscle === hover ? ' is-hover' : ''}`}
            onPointerEnter={() => onHover(m.muscle)} onClick={() => m.muscle && onPick(m.muscle)} />
        ))}
        {art.details.map((d, i) => <path key={i} className="muscle-line" d={d} />)}
        {art.skin.map((d, i) => <path key={i} className="body-skin" d={d} />)}
        {art.hair?.map((d, i) => <path key={i} className="body-skin" d={d} />)}
      </svg>
    </figure>
  )
}

export default function MuscleMap({ selected, onPick }: { selected?: Muscle; onPick: (m: Muscle | undefined) => void }) {
  const gender = useStore('profile')?.gender
  const [sex, setSex] = useState<Sex>(gender === 'female' ? 'female' : 'male')
  const [hover, setHover] = useState<Muscle>()
  const pick = (m: Muscle) => onPick(m === selected ? undefined : m)
  return (
    <div className="muscle-map">
      <div className="muscle-sex" role="radiogroup" aria-label="Body">
        {(['male', 'female'] as const).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={sex === s} onClick={() => setSex(s)}>{s === 'male' ? 'Male' : 'Female'}</button>
        ))}
      </div>
      <div className="muscle-views">
        <View sex={sex} side="front" selected={selected} hover={hover} onHover={setHover} onPick={pick} />
        <View sex={sex} side="back" selected={selected} hover={hover} onHover={setHover} onPick={pick} />
      </div>
      <p className="muscle-hint" aria-live="polite">{hover ? label(hover) : selected ? `${label(selected)} · tap again to clear` : 'Tap a muscle to filter'}</p>
      {/* The same choice for keyboards and screen readers. */}
      <select className="sr-only" aria-label="Muscle" value={selected ?? ''} onChange={(e) => onPick((e.target.value || undefined) as Muscle | undefined)}>
        <option value="">Any muscle</option>
        {ORDER.map((m) => <option key={m} value={m}>{label(m)}</option>)}
      </select>
    </div>
  )
}

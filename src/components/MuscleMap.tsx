// Tap a muscle to find exercises for it. The card and drawing are the chinnu-healthai app's muscle map
// (AnatomyFigure.tsx, lib/anatomyAssets.ts), used as is. With `multi`, several muscles can be picked.
import { useState } from 'react'
import type { Muscle } from '../types'
import { MUSCLES } from '../lib/library'
import { useStore } from '../lib/store'
import AnatomyFigure, { type Gender } from './AnatomyFigure'

export const muscleLabel = (m: Muscle) => MUSCLES.find((x) => x.id === m)?.label ?? m

type Props =
  | { multi?: false; selected?: Muscle; onPick: (m: Muscle | undefined) => void }
  | { multi: true; selected: Muscle[]; onPick: (m: Muscle[]) => void }

export default function MuscleMap(props: Props) {
  const profileGender = useStore('profile')?.gender
  const [gender, setGender] = useState<Gender>(profileGender === 'female' ? 'female' : 'male')
  const chosen: Muscle[] = props.multi === true ? props.selected : props.selected ? [props.selected] : []
  const tap = (m: Muscle) => {
    if (props.multi === true) props.onPick(chosen.includes(m) ? chosen.filter((x) => x !== m) : [...chosen, m])
    else props.onPick(m === props.selected ? undefined : m)
  }
  const clear = () => { if (props.multi === true) props.onPick([]); else props.onPick(undefined) }
  const footer = !chosen.length
    ? props.multi ? 'Tap one or more muscles' : 'Tap a muscle to filter'
    : `Showing ${chosen.map(muscleLabel).join(', ')}${props.multi ? ' · tap more to add' : ''}`
  return (
    <div className="explore-body-card">
      <div className="body-toggle" role="group" aria-label="Choose anatomy figure">
        <button type="button" className={gender === 'male' ? 'active' : ''} aria-pressed={gender === 'male'} onClick={() => setGender('male')}>Male</button>
        <button type="button" className={gender === 'female' ? 'active' : ''} aria-pressed={gender === 'female'} onClick={() => setGender('female')}>Female</button>
      </div>
      <div className="anatomy-pair">
        <div className="anatomy-view">
          <span>Front</span>
          <AnatomyFigure gender={gender} view="Front" selected={chosen} onSelect={tap} label={muscleLabel} />
        </div>
        <div className="anatomy-view">
          <span>Back</span>
          <AnatomyFigure gender={gender} view="Back" selected={chosen} onSelect={tap} label={muscleLabel} />
        </div>
      </div>
      <div className="body-card-footer">
        <small aria-live="polite">{footer}</small>
        {chosen.length > 0 && <button type="button" onClick={clear}>Clear ✕</button>}
      </div>
    </div>
  )
}

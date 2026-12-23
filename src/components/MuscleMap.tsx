// Tap a muscle to find exercises for it. The card and drawing are the chinnu-healthai app's muscle map
// (AnatomyFigure.tsx, lib/anatomyAssets.ts), used as is.
import { useState } from 'react'
import type { Muscle } from '../types'
import { MUSCLES } from '../lib/library'
import { useStore } from '../lib/store'
import AnatomyFigure, { type Gender } from './AnatomyFigure'

const label = (m: Muscle) => MUSCLES.find((x) => x.id === m)?.label ?? m

export default function MuscleMap({ selected, onPick }: { selected?: Muscle; onPick: (m: Muscle | undefined) => void }) {
  const profileGender = useStore('profile')?.gender
  const [gender, setGender] = useState<Gender>(profileGender === 'female' ? 'female' : 'male')
  return (
    <div className="explore-body-card">
      <div className="body-toggle" role="group" aria-label="Choose anatomy figure">
        <button type="button" className={gender === 'male' ? 'active' : ''} aria-pressed={gender === 'male'} onClick={() => setGender('male')}>Male</button>
        <button type="button" className={gender === 'female' ? 'active' : ''} aria-pressed={gender === 'female'} onClick={() => setGender('female')}>Female</button>
      </div>
      <div className="anatomy-pair">
        <div className="anatomy-view">
          <span>Front</span>
          <AnatomyFigure gender={gender} view="Front" selected={selected} onSelect={onPick} label={label} />
        </div>
        <div className="anatomy-view">
          <span>Back</span>
          <AnatomyFigure gender={gender} view="Back" selected={selected} onSelect={onPick} label={label} />
        </div>
      </div>
      <div className="body-card-footer">
        <small>{selected ? `Showing ${label(selected)}` : 'Tap a muscle to filter'}</small>
        {selected && <button type="button" onClick={() => onPick(undefined)}>Clear ✕</button>}
      </div>
    </div>
  )
}

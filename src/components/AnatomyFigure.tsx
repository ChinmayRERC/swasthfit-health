// The muscle chart drawing from the chinnu-healthai app, unchanged except that each muscle group
// selects one of this app's muscles (Muscle ids) instead of that app's regions.
import { ANATOMY } from '../lib/anatomyAssets'
import type { Muscle } from '../types'

type View = 'Front' | 'Back'
export type Gender = 'male' | 'female'

/**
 * Muscle map geometry adapted from react-native-body-highlighter 3.2.0 (MIT).
 * Copyright (c) 2022 ELABBASSI Hicham. See THIRD_PARTY_NOTICES.md.
 */

/* Dataset slugs map onto the muscles used by the exercise library. */
const MUSCLE_BY_SLUG: Record<string, Muscle> = {
  chest: 'chest',
  biceps: 'biceps',
  triceps: 'triceps',
  forearm: 'forearms',
  deltoids: 'shoulders',
  trapezius: 'traps',
  obliques: 'obliques',
  abs: 'abs',
  'upper-back': 'upper-back',
  'lower-back': 'lower-back',
  gluteal: 'glutes',
  quadriceps: 'quadriceps',
  adductors: 'adductors',
  hamstring: 'hamstrings',
  calves: 'calves',
  tibialis: 'calves',
}

/* Structural parts keep the dark silhouette look of the reference charts. */
const STRUCTURAL = new Set(['head', 'hair', 'neck', 'hands', 'feet', 'ankles', 'knees'])

const CHART_KEY = {
  male: { Front: 'maleFront', Back: 'maleBack' },
  female: { Front: 'femaleFront', Back: 'femaleBack' },
} as const

export default function AnatomyFigure({ gender, view, selected, onSelect, label }: {
  gender: Gender
  view: View
  /** One muscle, or several when more than one can be picked. */
  selected?: Muscle | Muscle[]
  /** Called with the muscle that was tapped (the caller decides whether it turns on or off). */
  onSelect?: (muscle: Muscle) => void
  label: (m: Muscle) => string
}) {
  const chart = ANATOMY[CHART_KEY[gender][view]]
  const interactive = Boolean(onSelect)

  const structural: string[] = []
  const regions = new Map<Muscle, string[]>()
  for (const part of chart.parts) {
    const paths = [...part.common, ...part.left, ...part.right]
    const muscle = STRUCTURAL.has(part.slug) ? undefined : MUSCLE_BY_SLUG[part.slug]
    if (!muscle) { structural.push(...paths); continue }
    regions.set(muscle, [...(regions.get(muscle) ?? []), ...paths])
  }

  return (
    <svg className={`anatomy-figure ${gender} ${view.toLowerCase()}`} viewBox={chart.viewBox} role="img" aria-label={`${gender} ${view.toLowerCase()} anatomical muscle chart`}>
      <path className="anatomy-base" d={chart.outline} aria-hidden="true" />
      <g className="anatomy-body" aria-hidden="true">
        {structural.map((d, i) => <path key={`s${i}`} d={d} />)}
      </g>
      {[...regions.entries()].map(([m, paths]) => {
        const active = Array.isArray(selected) ? selected.includes(m) : selected === m
        return (
          <g
            key={m}
            className={`anatomy-region${active ? ' selected' : ''}${interactive ? ' interactive' : ''}`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-pressed={interactive ? active : undefined}
            aria-label={interactive ? `${active ? 'Clear' : 'Select'} ${label(m)}` : undefined}
            onClick={() => onSelect?.(m)}
            onKeyDown={(e) => {
              if (interactive && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect?.(m) }
            }}
          >
            <title>{label(m)}</title>
            {paths.map((d, i) => <path key={`${m}${i}`} d={d} />)}
          </g>
        )
      })}
      <path className="anatomy-outline" d={chart.outline} aria-hidden="true" />
    </svg>
  )
}

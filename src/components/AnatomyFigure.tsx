// Tappable front/back muscle map. Geometry: react-native-body-highlighter (MIT), see THIRD_PARTY_NOTICES.md.
import type { Muscle } from '../types'
import { ANATOMY } from '../data/anatomy'

export type BodyView = 'Front' | 'Back'
export type BodyGender = 'male' | 'female'

/** Map slugs onto the app's muscle ids. Anything not listed is drawn as plain body. */
const MUSCLE_BY_SLUG: Record<string, Muscle> = {
  chest: 'chest', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms', deltoids: 'shoulders',
  trapezius: 'traps', obliques: 'obliques', abs: 'abs', 'upper-back': 'upper-back', 'lower-back': 'lower-back',
  gluteal: 'glutes', quadriceps: 'quadriceps', adductors: 'adductors', hamstring: 'hamstrings',
  calves: 'calves', tibialis: 'calves', neck: 'neck',
}

const CHART = {
  male: { Front: 'maleFront', Back: 'maleBack' },
  female: { Front: 'femaleFront', Back: 'femaleBack' },
} as const

interface Props {
  gender: BodyGender
  view: BodyView
  selected: string
  onSelect: (muscle: Muscle | '') => void
  label: (m: Muscle) => string
}

export default function AnatomyFigure({ gender, view, selected, onSelect, label }: Props) {
  const chart = ANATOMY[CHART[gender][view]]
  const body: string[] = []
  const regions = new Map<Muscle, string[]>()
  for (const part of chart.parts) {
    const paths = [...part.common, ...part.left, ...part.right]
    const m = MUSCLE_BY_SLUG[part.slug]
    if (!m) body.push(...paths)
    else regions.set(m, [...(regions.get(m) ?? []), ...paths])
  }

  return (
    <svg className={`anatomy ${gender}`} viewBox={chart.viewBox} role="group" aria-label={`${gender} body, ${view.toLowerCase()} view`}>
      <path className="anatomy-base" d={chart.outline} aria-hidden />
      <g className="anatomy-body" aria-hidden>{body.map((d, i) => <path key={i} d={d} />)}</g>
      {Array.from(regions.entries()).map(([m, paths]) => {
        const on = selected === m
        return (
          <g
            key={m}
            className={`anatomy-region${on ? ' selected' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${on ? 'Clear' : 'Show'} ${label(m)} exercises`}
            onClick={() => onSelect(on ? '' : m)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(on ? '' : m) }
            }}
          >
            <title>{label(m)}</title>
            {paths.map((d, i) => <path key={i} d={d} />)}
          </g>
        )
      })}
      <path className="anatomy-outline" d={chart.outline} aria-hidden />
    </svg>
  )
}

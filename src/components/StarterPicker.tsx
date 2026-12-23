// "Not sure where to start?": picture cards for each goal, each opening a ready-made program.
// The card that fits the profile's goal and level is marked first.
import type { Weekday } from '../types'
import { PROGRAMS, type Program } from '../lib/library'
import { useStore } from '../lib/store'
import { estimateMinutes, WEEKDAYS } from '../lib/workout'
import { Thumbs } from './RoutineBits'
import { muted } from './ui'

/** Which weekdays a whole program fills when added to the week. */
export const programDays = (p: Program): Weekday[] => (p.days.length === 3 ? ['Mon', 'Wed', 'Fri'] : [...WEEKDAYS].slice(0, p.days.length))

const GOALS: { program: string; title: string; line: string }[] = [
  { program: 'beginner-7-day', title: "I'm new to exercise", line: 'A gentle first week at home' },
  { program: 'hiit-20', title: 'Burn fat, get fit', line: '20 minutes, no equipment' },
  { program: 'full-body-3-day', title: 'Get stronger', line: '3 days a week, dumbbells' },
  { program: 'morning-yoga', title: 'Yoga and flexibility', line: 'A calm 25-minute flow' },
  { program: 'desk-break', title: 'Sore back from sitting', line: '8 minutes, at your desk' },
  { program: 'weekly-mix', title: 'A full week, all planned', line: 'Strength, yoga and cardio' },
  { program: 'common-yoga-protocol', title: 'Traditional yoga', line: 'Ministry of AYUSH protocol' },
]

export default function StarterPicker({ onOpen }: { onOpen: (p: Program) => void }) {
  const profile = useStore('profile')
  const best = profile?.level === 'beginner' ? 'beginner-7-day'
    : profile?.goal === 'lose' ? 'hiit-20' : profile?.goal === 'gain' || profile?.goal === 'strength' ? 'full-body-3-day' : 'weekly-mix'
  const order = [...GOALS].sort((a, b) => Number(b.program === best) - Number(a.program === best))
  return (
    <section>
      <div className="section-title"><div><h2>Not sure where to start?</h2><p style={{ ...muted, margin: 0 }}>Tap the one that sounds like you.</p></div></div>
      <div className="routine-grid">
        {order.map((g) => {
          const p = PROGRAMS.find((x) => x.id === g.program)
          if (!p) return null
          const items = p.days.flatMap((d) => d.items)
          const mins = Math.round(p.days.filter((d) => d.items.length).reduce((t, d) => t + estimateMinutes(d.items), 0) / Math.max(1, p.days.filter((d) => d.items.length).length))
          return (
            <button key={g.program} type="button" className="card starter-card" onClick={() => onOpen(p)}>
              <Thumbs items={items} size={80} />
              <b>{g.title} {g.program === best && <span className="chip">Best for you</span>}</b>
              <span style={muted}>{g.line} · ≈ {mins} min{p.days.length > 1 ? ` · ${p.days.length} days` : ''}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

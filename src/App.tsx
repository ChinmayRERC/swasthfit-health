// App shell placeholder. Layout, navigation and routing: Manasa's module (synopsis 5.1).
// shortcut: simple tabs until Manasa's router lands. Her routes: /workouts, /yoga, /routines, /progress (see pages/Workouts.tsx).
import { useState } from 'react'
import SignIn from './components/SignIn'
import Coach from './pages/Coach'
import Progress from './pages/Progress'
import VisionCoach from './pages/VisionCoach'
import Workouts from './pages/Workouts'

const PAGES = { workouts: 'Workouts', progress: 'Progress', vision: 'Vision Coach', coach: 'AI Coach', account: 'Account' } as const
type Page = keyof typeof PAGES

export default function App() {
  const [p, setP] = useState<Page>('workouts')
  return (
    <main>
      <header style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid rgba(127,127,127,.25)' }}>
        <b style={{ marginRight: 12 }}>SwasthFit</b>
        {(Object.keys(PAGES) as Page[]).map((k) => (
          <button key={k} onClick={() => setP(k)} aria-current={p === k ? 'page' : undefined} style={{ fontWeight: p === k ? 700 : 400 }}>{PAGES[k]}</button>
        ))}
      </header>
      {p === 'workouts' && <Workouts />}
      {p === 'progress' && <Progress />}
      {p === 'vision' && <VisionCoach />}
      {p === 'coach' && <Coach />}
      {p === 'account' && <div style={{ maxWidth: 720, margin: '0 auto', padding: 16 }}><SignIn /></div>}
    </main>
  )
}

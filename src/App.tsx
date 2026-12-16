// App shell placeholder. Layout, navigation and routing: Manasa's module (synopsis 5.1).
// shortcut: shows the Vision Coach directly until the layout lands; then route to it from the nav.
import VisionCoach from './pages/VisionCoach'

export default function App() {
  return (
    <main>
      <h1 style={{ textAlign: 'center' }}>SwasthFit</h1>
      <VisionCoach />
    </main>
  )
}

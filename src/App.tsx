// App shell placeholder. Layout, navigation and routing: Manasa's module (synopsis 5.1).
// shortcut: shows the finished screens directly until the layout lands; then route to them from the nav.
import SignIn from './components/SignIn'
import Coach from './pages/Coach'
import VisionCoach from './pages/VisionCoach'

export default function App() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 16 }}>
      <h1>SwasthFit</h1>
      <SignIn />
      <VisionCoach />
      <Coach />
    </main>
  )
}

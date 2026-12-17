
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import BottomNavigation from './BottomNavigation'
import VoiceCoach from './VoiceCoach'

export default function AppLayout() {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Outlet />
      </main>

      <VoiceCoach />
      <BottomNavigation />
    </div>
  )
}

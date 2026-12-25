
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import BottomNavigation from './BottomNavigation'
import VoiceCoach from './VoiceCoach'
import StorageWarning from './StorageWarning'

export default function AppLayout() {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <StorageWarning />
        <Suspense fallback={<div className="page-container" role="status" aria-live="polite"><p className="muted">Loading…</p></div>}>
          <Outlet />
        </Suspense>
      </main>

      <VoiceCoach />
      <BottomNavigation />
    </div>
  )
}

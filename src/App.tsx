// App shell and routing (synopsis 5.1). New users go to onboarding first.
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import { useStore } from './lib/store'
import Coach from './pages/Coach'
import Dashboard from './pages/Dashboard'
import FoodLogger from './pages/FoodLogger'
import { MedicalDisclaimer, PrivacyPolicy } from './pages/Legal'
import MealHistory from './pages/MealHistory'
import NotFound from './pages/NotFound'
import Onboarding from './pages/Onboarding'
import Profile from './pages/Profile'
import Progress from './pages/Progress'
import VisionCoach from './pages/VisionCoach'
import Workouts from './pages/Workouts'

/** Pages that need a profile (targets, weight for calories) send new users to onboarding. */
function NeedsProfile() {
  return useStore('profile') ? <Outlet /> : <Navigate to="/onboarding" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/disclaimer" element={<MedicalDisclaimer />} />
          <Route element={<NeedsProfile />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/food" element={<FoodLogger />} />
            <Route path="/meals" element={<MealHistory />} />
            <Route path="/workouts" element={<Workouts />} />
            <Route path="/yoga" element={<Workouts tab="yoga" />} />
            <Route path="/routines" element={<Workouts tab="routines" />} />
            <Route path="/vision-coach" element={<VisionCoach />} />
            <Route path="/coach" element={<Coach />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

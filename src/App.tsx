// App shell and routing (synopsis 5.1). New users go to onboarding first.
import { lazy } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import { useStore } from './lib/store'
import Dashboard from './pages/Dashboard'
import NotFound from './pages/NotFound'
import Onboarding from './pages/Onboarding'

// Heavier pages load when first opened (the exercise library, camera and AI code are large), so the app starts fast.
const Coach = lazy(() => import('./pages/Coach'))
const FoodLogger = lazy(() => import('./pages/FoodLogger'))
const MealHistory = lazy(() => import('./pages/MealHistory'))
const Profile = lazy(() => import('./pages/Profile'))
const Progress = lazy(() => import('./pages/Progress'))
const VisionCoach = lazy(() => import('./pages/VisionCoach'))
const Workouts = lazy(() => import('./pages/Workouts'))
const PrivacyPolicy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.PrivacyPolicy })))
const MedicalDisclaimer = lazy(() => import('./pages/Legal').then((m) => ({ default: m.MedicalDisclaimer })))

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

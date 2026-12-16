
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import AppLayout from './components/AppLayout'
import Dashboard from './pages/Dashboard'
import PlaceholderPage from './pages/PlaceholderPage'
import VisionCoach from './pages/VisionCoach'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />

          <Route
            path="/onboarding"
            element={
              <PlaceholderPage
                title="Onboarding"
                description="Set up your health and fitness profile."
              />
            }
          />

          <Route
            path="/food"
            element={
              <PlaceholderPage
                title="Food Logger"
                description="Record your daily meals and nutrition."
              />
            }
          />

          <Route
            path="/meals"
            element={
              <PlaceholderPage
                title="Meal History"
                description="View your previous meals and nutrition."
              />
            }
          />

          <Route
            path="/vision-coach"
            element={<VisionCoach />}
          />

          <Route
            path="/profile"
            element={
              <PlaceholderPage
                title="Profile"
                description="View and update your personal profile."
              />
            }
          />

          <Route
            path="/settings"
            element={
              <PlaceholderPage
                title="Settings"
                description="Manage your application preferences."
              />
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <PlaceholderPage
              title="Page not found"
              description="The requested page does not exist."
            />
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

import { NavLink } from 'react-router-dom'

export const NAV = [
  { to: '/', label: 'Today', icon: '⌂' },
  { to: '/food', label: 'Food Logger', icon: '🍽' },
  { to: '/meals', label: 'Meal History', icon: '▤' },
  { to: '/workouts', label: 'Workouts', icon: '🏋' },
  { to: '/yoga', label: 'Yoga', icon: '🧘' },
  { to: '/routines', label: 'Routines', icon: '🗓' },
  { to: '/vision-coach', label: 'Vision Coach', icon: '◉' },
  { to: '/coach', label: 'AI Coach', icon: '💬' },
  { to: '/progress', label: 'Progress', icon: '📈' },
  { to: '/profile', label: 'Profile', icon: '♙' },
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo">S</div>
        <div>
          <h2>SwasthFit</h2>
          <span>Healthy living</span>
        </div>
      </div>

      <p className="nav-heading">MENU</p>

      <nav className="sidebar-links" aria-label="Main">
        {NAV.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span className="nav-icon" aria-hidden="true">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">Your wellness journey starts here.</div>
    </aside>
  )
}

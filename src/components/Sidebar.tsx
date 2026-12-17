import { NavLink } from 'react-router-dom'
import Icon from './Icon'

export const NAV = [
  { to: '/', label: 'Today', icon: 'home' },
  { to: '/food', label: 'Food logger', icon: 'food' },
  { to: '/meals', label: 'Meal history', icon: 'list' },
  { to: '/workouts', label: 'Workouts', icon: 'dumbbell' },
  { to: '/yoga', label: 'Yoga', icon: 'yoga' },
  { to: '/routines', label: 'Routines', icon: 'cal' },
  { to: '/vision-coach', label: 'Vision Coach', icon: 'scan' },
  { to: '/coach', label: 'AI Coach', icon: 'msg' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/profile', label: 'Profile', icon: 'user' },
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
            <Icon name={link.icon} />
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">Your data stays on this device unless you sign in to sync.</div>
    </aside>
  )
}

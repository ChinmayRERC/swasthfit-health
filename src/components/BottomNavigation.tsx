import { NavLink } from 'react-router-dom'

// Phones: the five most-used pages. The rest are reachable from Today and Profile.
const links = [
  { to: '/', label: 'Today', icon: '⌂' },
  { to: '/food', label: 'Food', icon: '🍽' },
  { to: '/workouts', label: 'Workouts', icon: '🏋' },
  { to: '/progress', label: 'Progress', icon: '📈' },
  { to: '/profile', label: 'Profile', icon: '♙' },
]

export default function BottomNavigation() {
  return (
    <nav className="bottom-navigation" aria-label="Main">
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.to === '/'} className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}>
          <span aria-hidden="true">{link.icon}</span>
          <small>{link.label}</small>
        </NavLink>
      ))}
    </nav>
  )
}

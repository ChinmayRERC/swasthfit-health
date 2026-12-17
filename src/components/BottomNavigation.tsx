import { NavLink } from 'react-router-dom'
import Icon from './Icon'

// Phones: the five most-used pages. The rest are reachable from Today and Profile.
const links = [
  { to: '/', label: 'Today', icon: 'home' },
  { to: '/food', label: 'Food', icon: 'food' },
  { to: '/workouts', label: 'Workouts', icon: 'dumbbell' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/profile', label: 'Profile', icon: 'user' },
]

export default function BottomNavigation() {
  return (
    <nav className="bottom-navigation" aria-label="Main">
      {links.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.to === '/'} className={({ isActive }) => `bottom-nav-link ${isActive ? 'active' : ''}`}>
          <span><Icon name={link.icon} size={22} /></span>
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}

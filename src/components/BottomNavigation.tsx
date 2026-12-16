
import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Home', icon: '⌂' },
  { to: '/food', label: 'Food', icon: '♧' },
  { to: '/meals', label: 'Meals', icon: '▤' },
  { to: '/profile', label: 'Profile', icon: '♙' },
]

export default function BottomNavigation() {
  return (
    <nav className="bottom-navigation">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.to === '/'}
          className={({ isActive }) =>
            `bottom-nav-link ${isActive ? 'active' : ''}`
          }
        >
          <span>{link.icon}</span>
          <small>{link.label}</small>
        </NavLink>
      ))}
    </nav>
  )
}

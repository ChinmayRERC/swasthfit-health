
import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Dashboard', icon: '⌂' },
  { to: '/onboarding', label: 'Onboarding', icon: '◎' },
  { to: '/food', label: 'Food Logger', icon: '♧' },
  { to: '/meals', label: 'Meal History', icon: '▤' },
  { to: '/vision-coach', label: 'Vision Coach', icon: '◉' },
  { to: '/profile', label: 'Profile', icon: '♙' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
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

      <nav className="sidebar-links">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `nav-link ${isActive ? 'active' : ''}`
            }
          >
            <span className="nav-icon">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        Your wellness journey starts here.
      </div>
    </aside>
  )
}

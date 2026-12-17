import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <p className="eyebrow">SWASTHFIT</p>
          <h1>Page not found</h1>
          <p>The page you asked for does not exist. <Link to="/">Go to Today</Link></p>
        </div>
      </div>
    </div>
  )
}

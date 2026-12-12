/**
 * src/components/ProtectedRoute.jsx
 * ------------------------------------------------------------------
 * Route guard.
 *
 * It renders nothing until the session check on boot has finished.
 * Without that wait, a signed-in customer who hard-refreshes /cart would
 * be bounced to /login for a frame, because the app does not yet know who
 * they are.
 */
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, checking } = useAuth()
  const location = useLocation()

  if (checking) {
    return (
      <div className="page-loading">
        <Spinner label="Checking your session…" />
      </div>
    )
  }

  if (!isAuthenticated) {
    // `state.from` lets the Login page send the customer back to where
    // they were heading instead of always landing on the home page.
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="container narrow">
        <div className="panel panel--center">
          <h1 className="panel__title">Administrators only</h1>
          <p className="panel__text">
            This area is for store administrators. Your account does not have access.
          </p>
        </div>
      </div>
    )
  }

  return children
}

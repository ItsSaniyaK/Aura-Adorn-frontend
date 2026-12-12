/**
 * src/pages/Login.jsx
 * ------------------------------------------------------------------
 * The `identifier` field accepts either the email address or the
 * username -- auth-service resolves both, so the customer does not have
 * to remember which one they signed up with.
 */
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login, isAuthenticated, checking } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Where to go after a successful login. ProtectedRoute puts the page
  // the customer wanted in `state.from`.
  const destination = location.state?.from?.pathname ?? '/'

  if (!checking && isAuthenticated) {
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(identifier.trim(), password)
      navigate(destination, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__panel">
        <div className="auth__art" aria-hidden="true">
          <div className="auth__ring" />
        </div>

        <div className="auth__form-wrap">
          <h1 className="auth__title">Welcome back</h1>
          <p className="auth__subtitle">
            Sign in to see your cart, your orders and your details.
          </p>

          {error && (
            <div className="alert alert--error" role="alert">
              {error}
            </div>
          )}

          <form className="form" onSubmit={handleSubmit} noValidate>
            <label className="form__field">
              <span className="form__label">Email or username</span>
              <input
                className="input"
                type="text"
                name="identifier"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                minLength={3}
                maxLength={190}
                autoFocus
              />
            </label>

            <label className="form__field">
              <span className="form__label">Password</span>
              <span className="form__control">
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                />
                <button
                  type="button"
                  className="form__reveal"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>

            <button type="submit" className="btn btn--primary btn--lg" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth__switch">
            New to Aura Adorn? <Link to="/signup">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

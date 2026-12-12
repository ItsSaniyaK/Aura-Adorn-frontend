/**
 * src/pages/Signup.jsx
 * ------------------------------------------------------------------
 * Registration form. The constraints below are mirrors of
 * user-service's @Pattern/@Size rules, so an obvious typo is caught before
 * a round trip. The server still validates everything -- this is
 * convenience, not the security boundary.
 */
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { userApi } from '../services/api'

const EMPTY = {
  username: '',
  email: '',
  phNo: '',
  address: '',
  password: '',
  confirmPassword: '',
}

export default function Signup() {
  const { isAuthenticated, checking } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [form, setForm] = useState(EMPTY)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (!checking && isAuthenticated) {
    return <Navigate to="/" replace />
  }

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  /** Client-side checks, so the obvious mistakes never reach the network. */
  function validate() {
    if (form.username.trim().length < 3) return 'Username must be at least 3 characters.'
    if (!/^[A-Za-z0-9 _.-]+$/.test(form.username.trim())) {
      return 'Username may only contain letters, numbers, spaces, dot, dash and underscore.'
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      return 'Please enter a valid email address.'
    }
    if (!/^(?:\+?91[-\s]?)?[6-9]\d{9}$/.test(form.phNo.trim())) {
      return 'Please enter a valid 10-digit Indian mobile number.'
    }
    if (form.password.length < 8) return 'Password must be at least 8 characters.'
    if (!/(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      return 'Password must contain at least one letter and one number.'
    }
    if (form.password !== form.confirmPassword) return 'The two passwords do not match.'
    if (form.address.trim().length < 10) {
      return 'Please enter a delivery address of at least 10 characters.'
    }
    return null
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)

    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }

    setSubmitting(true)
    try {
      await userApi.register({
        username: form.username.trim(),
        email: form.email.trim(),
        phNo: form.phNo.trim(),
        address: form.address.trim(),
        password: form.password,
      })
      toast.success('Account created. Please sign in to continue.')
      navigate('/login', { replace: true })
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
          <h1 className="auth__title">Create your account</h1>
          <p className="auth__subtitle">
            One account for your cart, your orders and faster checkout.
          </p>

          {error && (
            <div className="alert alert--error" role="alert">
              {error}
            </div>
          )}

          <form className="form" onSubmit={handleSubmit} noValidate>
            <label className="form__field">
              <span className="form__label">Full name</span>
              <input
                className="input"
                type="text"
                name="username"
                autoComplete="name"
                value={form.username}
                onChange={update('username')}
                required
                minLength={3}
                maxLength={60}
              />
            </label>

            <label className="form__field">
              <span className="form__label">Email address</span>
              <input
                className="input"
                type="email"
                name="email"
                autoComplete="email"
                value={form.email}
                onChange={update('email')}
                required
                maxLength={190}
              />
            </label>

            <label className="form__field">
              <span className="form__label">Mobile number</span>
              <input
                className="input"
                type="tel"
                name="phNo"
                autoComplete="tel-national"
                inputMode="numeric"
                placeholder="9876543210"
                value={form.phNo}
                onChange={update('phNo')}
                required
                maxLength={15}
              />
              <span className="form__hint">10 digits, starting 6–9.</span>
            </label>

            <label className="form__field">
              <span className="form__label">Delivery address</span>
              <textarea
                className="input input--area"
                name="address"
                autoComplete="street-address"
                rows={3}
                value={form.address}
                onChange={update('address')}
                required
                minLength={10}
                maxLength={500}
              />
            </label>

            <label className="form__field">
              <span className="form__label">Password</span>
              <span className="form__control">
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={update('password')}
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
              <span className="form__hint">
                At least 8 characters, including one letter and one number.
              </span>
            </label>

            <label className="form__field">
              <span className="form__label">Confirm password</span>
              <input
                className="input"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={update('confirmPassword')}
                required
                minLength={8}
                maxLength={72}
              />
            </label>

            <button type="submit" className="btn btn--primary btn--lg" disabled={submitting}>
              {submitting ? 'Creating your account…' : 'Create account'}
            </button>
          </form>

          <p className="auth__switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

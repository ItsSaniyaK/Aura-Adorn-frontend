/**
 * src/pages/Account.jsx
 * ------------------------------------------------------------------
 * The customer's own profile. The id is taken from the session (which the
 * backend derived from the JWT), so this page cannot address anyone else's
 * account.
 */
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { userApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import Spinner from '../components/Spinner'

const EMPTY = { username: '', email: '', phNo: '', address: '' }

export default function Account() {
  const { user, logout, refreshSession } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!user?.userid) {
      setLoading(false)
      return
    }
    userApi
      .getById(user.userid)
      .then((profile) => {
        setForm({
          username: profile?.username ?? '',
          email: profile?.email ?? '',
          phNo: profile?.phNo ?? '',
          address: profile?.address ?? '',
        })
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [user?.userid])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    try {
      // The password is only sent when the customer typed a new one, so
      // changing an address never needs the current password retyped.
      const payload = { ...form }
      if (password) {
        payload.password = password
      }
      await userApi.update(user.userid, payload)
      toast.success('Your details have been updated.')
      setPassword('')
      await refreshSession()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    await logout()
    toast.info('You have been signed out.')
    navigate('/')
  }

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading your details…" />
      </div>
    )
  }

  return (
    <div className="container page">
      <h1 className="page__title">Your account</h1>

      <div className="account">
        <section className="account__form-wrap">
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
                inputMode="numeric"
                value={form.phNo}
                onChange={update('phNo')}
                required
                maxLength={15}
              />
            </label>

            <label className="form__field">
              <span className="form__label">Delivery address</span>
              <textarea
                className="input input--area"
                name="address"
                rows={3}
                value={form.address}
                onChange={update('address')}
                required
                minLength={10}
                maxLength={500}
              />
            </label>

            <label className="form__field">
              <span className="form__label">New password (optional)</span>
              <input
                className="input"
                type="password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={72}
              />
              <span className="form__hint">
                Leave this empty to keep your current password.
              </span>
            </label>

            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>

        <aside className="account__side">
          <div className="panel">
            <h2 className="panel__title">{user?.username}</h2>
            <p className="panel__text">{user?.email}</p>
            <p className="panel__meta">
              Role: <strong>{user?.role ?? 'CUSTOMER'}</strong>
            </p>
          </div>

          <nav className="account__links" aria-label="Account">
            <Link to="/orders" className="btn btn--ghost btn--block">
              Order history
            </Link>
            <Link to="/cart" className="btn btn--ghost btn--block">
              Your cart
            </Link>
            {user?.role === 'ADMIN' && (
              <Link to="/admin" className="btn btn--ghost btn--block">
                Admin console
              </Link>
            )}
            <button type="button" className="btn btn--text btn--block" onClick={handleLogout}>
              Sign out
            </button>
          </nav>
        </aside>
      </div>
    </div>
  )
}

/**
 * src/context/AuthContext.jsx
 * ------------------------------------------------------------------
 * Who is signed in, and how the app finds out.
 *
 * There is no token in this context and no localStorage. On boot it calls
 * GET /api/auth/session, and the backend answers from the HTTP-only
 * cookie. That is the entire mechanism: refresh the page, the cookie is
 * still there, and the user is still signed in.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, resetCsrfTokens, userApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // `checking` covers the very first session call. Without it the app
  // would briefly render "signed out" and then flip, which looks like a
  // bug and can bounce a signed-in user off a protected route.
  const [checking, setChecking] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const session = await authApi.session()
      if (session?.authenticated) {
        // The session endpoint is the single source of identity: the user
        // id comes from the JWT on the server, not from anything the
        // browser stored, so it cannot be tampered with.
        setUser({
          userid: session.userid ?? null,
          username: session.username,
          email: session.email,
          role: session.role,
        })
        return session
      }
      setUser(null)
      return session
    } catch {
      // A failed session call means "not signed in" as far as the UI is
      // concerned. It must not throw, or a backend outage would leave the
      // whole site blank.
      setUser(null)
      return null
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

  const login = useCallback(async (identifier, password) => {
    const result = await authApi.login(identifier, password)
    // The session changed, so any CSRF token fetched before login is stale.
    // Dropping the cache makes the next write fetch a fresh one.
    resetCsrfTokens()
    setUser({
      userid: result?.userid ?? null,
      username: result?.username ?? null,
      email: result?.email ?? null,
      role: result?.role ?? 'CUSTOMER',
    })
    return result
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // Even if the revoke call fails, drop the local state: the user asked
      // to leave and the UI must reflect that immediately.
    }
    resetCsrfTokens()
    setUser(null)
  }, [])

  const loadProfile = useCallback(async (userid) => {
    if (!userid) return null
    try {
      return await userApi.getById(userid)
    } catch {
      return null
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      checking,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
      refreshSession,
      loadProfile,
    }),
    [user, checking, login, logout, refreshSession, loadProfile]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}

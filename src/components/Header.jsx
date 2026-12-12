/**
 * src/components/Header.jsx
 * ------------------------------------------------------------------
 * Sticky navigation: brand, section links, cart badge, account.
 *
 * Responsive behaviour without a JS menu library: the links collapse
 * behind a checkbox-free button that toggles a class on the nav element.
 * That keeps the header working with no JavaScript at all, which is
 * better for accessibility than a div with a click handler.
 */
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

export default function Header() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { totalItems } = useCart()
  const navigate = useNavigate()

  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  // Solid background once the page has scrolled, so the header never sits
  // on top of the hero image as a transparent strip.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu after any navigation.
  //
  // Keyed on the PATHNAME, not on `navigate`. The navigate function keeps
  // the same identity for the life of the component, so depending on it
  // means the effect never re-runs and the menu stays open over the page
  // the customer just navigated to.
  const { pathname } = useLocation()
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <header className={`header ${scrolled ? 'header--scrolled' : ''}`}>
      <div className="header__inner container">
        <Link to="/" className="brand" aria-label="Aura Adorn home">
          <span className="brand__mark" aria-hidden="true">
            &#9670;
          </span>
          <span className="brand__text">
            <span className="brand__name">Aura Adorn</span>
            <span className="brand__tagline">Fine Earrings</span>
          </span>
        </Link>

        <button
          type="button"
          className="header__toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          <span className={`burger ${menuOpen ? 'burger--open' : ''}`} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>

        <nav
          id="primary-navigation"
          className={`nav ${menuOpen ? 'nav--open' : ''}`}
          aria-label="Primary"
        >
          <NavLink to="/" className="nav__link" end>
            Home
          </NavLink>
          <NavLink to="/#categories" className="nav__link">
            Categories
          </NavLink>
          <NavLink to="/#collection" className="nav__link">
            Collection
          </NavLink>

          {isAdmin && (
            <NavLink to="/admin" className="nav__link nav__link--admin">
              Admin
            </NavLink>
          )}

          <div className="nav__actions">
            <Link to="/cart" className="cart-button" aria-label={`Cart, ${totalItems} item(s)`}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
                <path
                  d="M6 6h15l-1.5 9h-12z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="9" cy="20" r="1.6" fill="currentColor" />
                <circle cx="18" cy="20" r="1.6" fill="currentColor" />
              </svg>
              <span className="cart-button__label">Cart</span>
              {totalItems > 0 && <span className="cart-button__badge">{totalItems}</span>}
            </Link>

            {isAuthenticated ? (
              <div className="account-menu">
                <Link to="/account" className="btn btn--ghost btn--sm">
                  {user?.username ?? 'Account'}
                </Link>
                <button type="button" className="btn btn--text btn--sm" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost btn--sm">
                  Login
                </Link>
                <Link to="/signup" className="btn btn--primary btn--sm">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  )
}

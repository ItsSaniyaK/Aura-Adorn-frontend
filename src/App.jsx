/**
 * src/App.jsx
 * ------------------------------------------------------------------
 * Routes and the shared page chrome.
 *
 *   /            Home          -- hero, categories, product grid, cart banner
 *   /product/:id ProductDetail
 *   /login       Login
 *   /signup      Signup
 *   /cart        Cart          -- protected
 *   /orders      Orders        -- protected
 *   /account     Account       -- protected
 *   /admin       Admin         -- protected, ADMIN only
 */
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import Header from './components/Header'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'

import Home from './pages/Home'
import ProductDetail from './pages/ProductDetail'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Cart from './pages/Cart'
import Orders from './pages/Orders'
import Account from './pages/Account'
import Admin from './pages/Admin'
import NotFound from './pages/NotFound'

export default function App() {
  const location = useLocation()

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      {/* New page, new scroll position. Without this you land halfway down
          the product list on every navigation. */}
      <ScrollToTop />

      <Header />

      <main id="main" className="app__main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route
            path="/cart"
            element={
              <ProtectedRoute>
                <Cart />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <Orders />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <Admin />
              </ProtectedRoute>
            }
          />

          {/* Old or mistyped path -> the storefront, not a dead end. */}
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <Footer />

      {/* Announce the route change for screen readers on navigation. */}
      <div className="sr-only" aria-live="polite">
        {location.pathname}
      </div>
    </div>
  )
}

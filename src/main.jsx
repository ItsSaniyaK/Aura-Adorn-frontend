/**
 * src/main.jsx
 * ------------------------------------------------------------------
 * Application entry point.
 *
 * Provider order matters:
 *   BrowserRouter   -> needs no app state
 *   ToastProvider   -> independent, so everything below can use it
 *   AuthProvider    -> the cart, checkout and routes all read from it
 *   CartProvider    -> depends on isAuthenticated from AuthProvider
 *   CheckoutProvider-> depends on auth, cart and toasts
 *
 * The provider order is load-bearing: CheckoutProvider sits inside
 * CartProvider because it re-reads the cart after a successful payment.
 */
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { CheckoutProvider } from './context/CheckoutContext'
import { ToastProvider } from './context/ToastContext'
import './styles/global.css'
import './styles/components.css'
import './styles/pages.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <CheckoutProvider>
              <App />
            </CheckoutProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
)

/**
 * src/context/CartContext.jsx
 * ------------------------------------------------------------------
 * One cart, shared by the header badge, the product grid and the cart
 * page, so a quantity change is reflected everywhere at once.
 *
 * The cart is owned by cart-service, keyed to the JWT. The frontend never
 * keeps a private copy of prices as the source of truth -- every total it
 * shows comes back from the server, which is what stops a tampered client
 * from "paying" a different amount.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cartApi } from '../services/api'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)

/** Shown before the first server response arrives, and on error. */
const EMPTY_CART = {
  items: [],
  totalItems: 0,
  productCount: 0,
  subtotal: 0,
  shipping: 0,
  grandTotal: 0,
  freeShippingApplied: false,
  freeShippingThreshold: 0,
}

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const [cart, setCart] = useState(EMPTY_CART)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      // Signed out -> there is no cart to show. Reset rather than leaving
      // the previous customer's items on screen.
      setCart(EMPTY_CART)
      return EMPTY_CART
    }
    setLoading(true)
    try {
      const data = await cartApi.get()
      const next = data ? { ...EMPTY_CART, ...data } : EMPTY_CART
      setCart(next)
      setError(null)
      return next
    } catch (err) {
      setError(err.message)
      return cart
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  // Load the cart whenever the signed-in state changes, so signing in
  // shows the right cart and signing out clears the badge.
  useEffect(() => {
    refresh()
  }, [refresh])

  const run = useCallback(async (action) => {
    setBusy(true)
    setError(null)
    try {
      const data = await action()
      const next = data ? { ...EMPTY_CART, ...data } : EMPTY_CART
      setCart(next)
      return { ok: true, cart: next }
    } catch (err) {
      setError(err.message)
      // Re-read from the server: our optimistic guess about the new total
      // may be wrong, and the server is the authority.
      await refresh()
      return { ok: false, message: err.message }
    } finally {
      setBusy(false)
    }
  }, [refresh])

  const addItem = useCallback(
    (pid, quantity = 1) => run(() => cartApi.add(pid, quantity)),
    [run]
  )

  const updateQuantity = useCallback(
    (cid, quantity) => run(() => cartApi.updateQuantity(cid, quantity)),
    [run]
  )

  const removeItem = useCallback((cid) => run(() => cartApi.removeItem(cid)), [run])

  const clear = useCallback(() => run(() => cartApi.clear()), [run])

  const value = useMemo(
    () => ({
      cart,
      items: cart.items ?? [],
      totalItems: cart.totalItems ?? 0,
      productCount: cart.productCount ?? 0,
      subtotal: cart.subtotal ?? 0,
      grandTotal: cart.grandTotal ?? 0,
      loading,
      busy,
      error,
      isEmpty: (cart.items?.length ?? 0) === 0,
      addItem,
      updateQuantity,
      removeItem,
      clear,
      refresh,
    }),
    [cart, loading, busy, error, addItem, updateQuantity, removeItem, clear, refresh]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used inside <CartProvider>')
  }
  return context
}

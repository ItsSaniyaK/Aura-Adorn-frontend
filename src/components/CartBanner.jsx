/**
 * src/components/CartBanner.jsx
 * ------------------------------------------------------------------
 * The cart summary strip that sits between the product grid and the
 * footer: item count, total, and the two actions a customer wants next.
 *
 * Every figure comes from cart-service's own arithmetic, so the number
 * shown here is the number that will be charged.
 */
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../utils/format'

export default function CartBanner() {
  const {
    items,
    totalItems,
    productCount,
    subtotal,
    grandTotal,
    freeShippingApplied,
    freeShippingThreshold,
    isEmpty,
    busy,
  } = useCart()
  const { checkout, isWorking, isActive } = useCheckout()
  const { isAuthenticated } = useAuth()

  if (isEmpty) {
    return (
      <section className="cart-banner cart-banner--empty" id="cart">
        <div className="container cart-banner__inner">
          <div>
            <h2 className="cart-banner__title">Your cart is waiting</h2>
            <p className="cart-banner__text">
              Nothing here yet. Every piece in the collection is finished by hand and
              ships in 2&ndash;4 days.
            </p>
          </div>
          <a href="#collection" className="btn btn--primary">
            Browse the collection
          </a>
        </div>
      </section>
    )
  }

  const amountToFreeShipping = Math.max(0, Number(freeShippingThreshold ?? 0) - Number(subtotal ?? 0))

  return (
    <section className="cart-banner" id="cart">
      <div className="container cart-banner__inner">
        <div className="cart-banner__summary">
          <h2 className="cart-banner__title">
            {totalItems} item{totalItems === 1 ? '' : 's'} in your cart
          </h2>
          <p className="cart-banner__text">
            {productCount} product{productCount === 1 ? '' : 's'} &middot; Subtotal{' '}
            <strong>{formatPrice(subtotal)}</strong>
          </p>
          <p className="cart-banner__note">
            {freeShippingApplied
              ? 'Shipping is on us.'
              : `Add ${formatPrice(amountToFreeShipping)} more for free shipping.`}
          </p>
        </div>

        <div className="cart-banner__actions">
          <div className="cart-banner__total">
            <span>Total</span>
            <strong>{formatPrice(grandTotal)}</strong>
          </div>
          <Link to="/cart" className="btn btn--ghost">
            View Cart
          </Link>
          <button
            type="button"
            className="btn btn--primary"
            onClick={checkout}
            disabled={busy || isWorking || isActive || items.length === 0}
          >
            {isAuthenticated ? 'Checkout' : 'Sign in to check out'}
          </button>
        </div>
      </div>
    </section>
  )
}

/**
 * src/pages/Cart.jsx
 * ------------------------------------------------------------------
 * The cart page. Every figure here is computed by cart-service, so what
 * the customer sees is what will be charged.
 */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useCheckout } from '../context/CheckoutContext'
import { useToast } from '../context/ToastContext'
import CheckoutOverlay from '../components/CheckoutOverlay'
import EmptyState from '../components/EmptyState'
import Spinner from '../components/Spinner'
import { formatPrice } from '../utils/format'

export default function Cart() {
  const {
    items,
    totalItems,
    productCount,
    subtotal,
    grandTotal,
    shipping,
    freeShippingApplied,
    freeShippingThreshold,
    loading,
    busy,
    error,
    isEmpty,
    updateQuantity,
    removeItem,
    clear,
  } = useCart()
  const { checkout, isWorking, isActive } = useCheckout()
  const toast = useToast()
  const navigate = useNavigate()
  const [clearing, setClearing] = useState(false)

  async function handleClear() {
    // This empties the cart, so it asks first. No browser confirm(): it
    // cannot be styled and is easy to dismiss by accident.
    if (!window.confirm('Remove everything from your cart?')) {
      return
    }
    setClearing(true)
    const result = await clear()
    setClearing(false)
    if (result.ok) {
      toast.info('Cart cleared.')
    } else {
      toast.error(result.message)
    }
  }

  async function handleRemove(cid, name) {
    const result = await removeItem(cid)
    if (result.ok) {
      toast.info(`${name} removed from your cart.`)
    } else {
      toast.error(result.message)
    }
  }

  async function handleQuantity(cid, quantity, name) {
    if (quantity < 1) {
      await handleRemove(cid, name)
      return
    }
    const result = await updateQuantity(cid, quantity)
    if (!result.ok) {
      toast.error(result.message)
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading your cart…" />
      </div>
    )
  }

  return (
    <div className="container page">
      <h1 className="page__title">Your cart</h1>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {isEmpty ? (
        <EmptyState
          title="Your cart is empty"
          message="Nothing here yet. The collection is a good place to start."
          action={
            <Link to="/#collection" className="btn btn--primary">
              Browse the collection
            </Link>
          }
        />
      ) : (
        <div className="cart-layout">
          <section className="cart-lines" aria-label="Items in your cart">
            <div className="cart-lines__head">
              <span>
                {totalItems} item{totalItems === 1 ? '' : 's'} &middot; {productCount} product
                {productCount === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                className="btn btn--text"
                onClick={handleClear}
                disabled={clearing || busy}
              >
                {clearing ? 'Clearing…' : 'Clear cart'}
              </button>
            </div>

            <ul className="cart-lines__list">
              {items.map((item) => (
                <li key={item.cid} className="cart-line">
                  <Link to={`/product/${item.pid}`} className="cart-line__media">
                    {item.image ? (
                      <img src={item.image} alt={item.pname} loading="lazy" />
                    ) : (
                      <span className="cart-line__placeholder" aria-hidden="true" />
                    )}
                  </Link>

                  <div className="cart-line__info">
                    <h2 className="cart-line__title">
                      <Link to={`/product/${item.pid}`}>{item.pname}</Link>
                    </h2>
                    {item.categoryName && (
                      <p className="cart-line__meta">{item.categoryName}</p>
                    )}
                    <p className="cart-line__unit">
                      {formatPrice(item.lineTotal)} &middot; {formatPrice(item.unitPrice)} each
                    </p>
                  </div>

                  <div className="cart-line__quantity">
                    <span className="sr-only">Quantity for {item.pname}</span>
                    <button
                      type="button"
                      onClick={() => handleQuantity(item.cid, item.quantity - 1, item.pname)}
                      disabled={busy}
                      aria-label={`Decrease quantity of ${item.pname}`}
                    >
                      &minus;
                    </button>
                    <span aria-live="polite">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleQuantity(item.cid, item.quantity + 1, item.pname)}
                      disabled={busy || item.quantity >= 10}
                      aria-label={`Increase quantity of ${item.pname}`}
                    >
                      +
                    </button>
                  </div>

                  <div className="cart-line__total">{formatPrice(item.lineTotal)}</div>

                  <button
                    type="button"
                    className="cart-line__remove"
                    onClick={() => handleRemove(item.cid, item.pname)}
                    disabled={busy}
                    aria-label={`Remove ${item.pname} from cart`}
                  >
                    &times;
                  </button>
                </li>
              ))}
            </ul>

            <Link to="/#collection" className="btn btn--ghost">
              Continue shopping
            </Link>
          </section>

          <aside className="summary" aria-label="Order summary">
            <h2 className="summary__title">Summary</h2>

            <dl className="summary__rows">
              <div className="summary__row">
                <dt>Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              <div className="summary__row">
                <dt>Shipping</dt>
                <dd>{freeShippingApplied ? 'Free' : formatPrice(shipping)}</dd>
              </div>
              <div className="summary__row summary__row--total">
                <dt>Total</dt>
                <dd>{formatPrice(grandTotal)}</dd>
              </div>
            </dl>

            {!freeShippingApplied && (
              <p className="summary__note">
                Spend {formatPrice(Math.max(0, Number(freeShippingThreshold) - Number(subtotal)))}{' '}
                more for free shipping.
              </p>
            )}

            <button
              type="button"
              className="btn btn--primary btn--lg btn--block"
              onClick={checkout}
              disabled={busy || isWorking || isActive}
            >
              {isWorking ? 'Working…' : 'Proceed to checkout'}
            </button>

            <button
              type="button"
              className="btn btn--text btn--block"
              onClick={() => navigate('/orders')}
            >
              View past orders
            </button>

            <p className="summary__fine">
              Payment is handled by Razorpay. We never see or store your card details.
            </p>
          </aside>
        </div>
      )}

      <CheckoutOverlay />
    </div>
  )
}

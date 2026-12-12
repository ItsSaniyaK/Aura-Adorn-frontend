/**
 * src/pages/Orders.jsx
 * ------------------------------------------------------------------
 * Order history for the signed-in customer. Each order is shown as it
 * was placed: product names and prices are frozen snapshots, so a later
 * price change never rewrites an old order.
 */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { orderApi } from '../services/api'
import { useCart } from '../context/CartContext'
import EmptyState from '../components/EmptyState'
import Spinner from '../components/Spinner'
import { formatDate, formatPrice } from '../utils/format'

/** The three states order-service actually persists. */
const STATUS_TONE = {
  CREATED: 'warning',
  SUCCESS: 'success',
  FAILED: 'error',
}

const STATUS_TEXT = {
  CREATED: 'Awaiting payment',
  SUCCESS: 'Payment successful',
  FAILED: 'Payment failed',
}

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { refresh: refreshCart } = useCart()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await orderApi.history()
      setOrders(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    // An order whose payment is still open is sitting in the cart, so bring
    // the badge back in line with the backend.
    refreshCart()
  }, [load, refreshCart])

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading your orders…" />
      </div>
    )
  }

  return (
    <div className="container page">
      <h1 className="page__title">Your orders</h1>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          message="When you pay for something, it will appear here with its status."
          action={
            <Link to="/#collection" className="btn btn--primary">
              Start shopping
            </Link>
          }
        />
      ) : (
        <ul className="orders">
          {orders.map((order) => {
            const tone = STATUS_TONE[order.status] ?? 'neutral'
            return (
              <li key={order.oid} className="order">
                <div className="order__head">
                  <div>
                    <h2 className="order__id">Order #{order.oid}</h2>
                    <p className="order__meta">Placed {formatDate(order.createdAt)}</p>
                  </div>
                  <div className="order__badges">
                    <span className={`status status--${tone}`}>
                      {STATUS_TEXT[order.status] ?? order.status}
                    </span>
                    <span className="order__total">{formatPrice(order.totalAmount)}</span>
                  </div>
                </div>

                <ul className="order__items">
                  {(order.items ?? []).map((item) => (
                    <li key={item.oiid} className="order__item">
                      <Link to={`/product/${item.pid}`}>{item.pname}</Link>
                      <span className="order__item-quantity">× {item.quantity}</span>
                      <span className="order__item-total">{formatPrice(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                {/* The breakdown is what the backend stored and charged,
                    not a recalculation from the live catalogue. */}
                <dl className="order__totals">
                  <div className="order__total-row">
                    <dt>Subtotal</dt>
                    <dd>{formatPrice(order.subtotalAmount)}</dd>
                  </div>
                  <div className="order__total-row">
                    <dt>Shipping</dt>
                    <dd>
                      {Number(order.shippingAmount) === 0
                        ? 'Free'
                        : formatPrice(order.shippingAmount)}
                    </dd>
                  </div>
                  <div className="order__total-row order__total-row--grand">
                    <dt>Total paid</dt>
                    <dd>{formatPrice(order.totalAmount)}</dd>
                  </div>
                </dl>

                {order.razorpayPaymentId && (
                  <p className="order__payment">
                    Payment reference: <code>{order.razorpayPaymentId}</code>
                  </p>
                )}

                {order.status === 'CREATED' && (
                  <p className="order__hint">
                    Created but never paid. Your cart was left untouched, so you can
                    simply check out again.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

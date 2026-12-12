/**
 * src/components/CheckoutOverlay.jsx
 * ------------------------------------------------------------------
 * The panel that shows checkout progress and the final result.
 *
 * Reads the shared CheckoutContext, so the Checkout button that started
 * the flow and this panel are always describing the same state.
 */
import { useNavigate } from 'react-router-dom'
import { useCheckout, CHECKOUT_STEPS } from '../context/CheckoutContext'
import Spinner from './Spinner'

export default function CheckoutOverlay() {
  const { step, orderId, error, isWorking, stepText, isActive, isSuccess, isFailed, reset } =
    useCheckout()
  const navigate = useNavigate()

  if (!isActive) {
    return null
  }

  const title = isSuccess
    ? 'Payment successful'
    : isFailed
      ? 'Payment not completed'
      : 'Checkout'

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
      <div className="overlay__panel">
        <h2 id="checkout-title" className="overlay__title">
          {title}
        </h2>

        {orderId && <p className="overlay__meta">Order reference #{orderId}</p>}

        <div className="overlay__body">
          {isWorking && <Spinner label={stepText} />}

          {step === CHECKOUT_STEPS.AWAITING_PAYMENT && !isWorking && (
            <p className="overlay__text">
              Complete the payment in the Razorpay window. This panel updates on its own.
            </p>
          )}

          {isSuccess && (
            <div className="overlay__result overlay__result--success">
              <p>
                Thank you. Your order is confirmed and your cart has been emptied.
              </p>
              <div className="overlay__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    reset()
                    navigate('/orders')
                  }}
                >
                  View my orders
                </button>
                <button type="button" className="btn btn--ghost" onClick={reset}>
                  Continue shopping
                </button>
              </div>
            </div>
          )}

          {isFailed && (
            <div className="overlay__result overlay__result--failed">
              <p>{error}</p>
              <p className="overlay__hint">
                Nothing has been charged. Your cart is exactly as you left it.
              </p>
              <div className="overlay__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    reset()
                    navigate('/cart')
                  }}
                >
                  Back to cart
                </button>
                <button type="button" className="btn btn--ghost" onClick={reset}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
